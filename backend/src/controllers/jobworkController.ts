import { Request, Response } from "express";
import Jobwork from "../models/Jobwork";
import Karigar from "../models/Karigar";
import LedgerEntry from "../models/LedgerEntry";

export const getJobworks = async (req: Request, res: Response): Promise<void> => {
  try {
    const jobworks = await Jobwork.find().sort({ createdAt: -1 }).lean();
    res.json(jobworks);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.body.jobNo) {
      const count = await Jobwork.countDocuments();
      req.body.jobNo = `JOB-${String(count + 1).padStart(3, "0")}`;
    }
    const newJobwork = new Jobwork(req.body);
    const saved = await newJobwork.save();

    // Auto-update Karigar fine gold liability & ledger entry
    if (saved.karigarId && saved.fineGoldIssued) {
      const kId = saved.karigarId;
      const fineIssued = Number(saved.fineGoldIssued) || 0;

      await Karigar.findByIdAndUpdate(kId, {
        $inc: {
          goldIssued: fineIssued,
          fineGoldBalance: fineIssued,
          jobCount: 1,
        },
      });

      await LedgerEntry.create({
        date: saved.issueDate || new Date().toISOString().split("T")[0],
        voucher: saved.jobNo,
        vno: saved.jobNo,
        party: saved.karigarName,
        account: "FINE GOLD ISSUE A/C",
        particulars: `Fine Gold ${fineIssued}g issued for Jobwork ${saved.jobNo} (${saved.itemName})`,
        debit: fineIssued,
        credit: 0,
        balance: fineIssued,
        voucherType: "Fine Gold Issue",
      });
    }

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = String(id);
    let query: any = { _id: idStr };
    if (!idStr.match(/^[0-9a-fA-F]{24}$/)) {
      query = { jobNo: idStr };
    }

    const previousJob = await Jobwork.findOne(query);
    const updated = await Jobwork.findOneAndUpdate(query, req.body, { new: true });
    if (!updated) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    // Auto-update Karigar liability upon completion
    if (
      updated.status === "Completed & Inwarded" &&
      previousJob &&
      previousJob.status !== "Completed & Inwarded"
    ) {
      const kId = updated.karigarId;
      const fineReturned = Number(updated.fineGoldReturned) || 0;
      const scrapWt = Number(updated.returnedScrapWeight) || 0;
      const scrapTouch = Number(updated.returnedScrapPurity) || 91.6;
      const fineScrapReturned = (scrapWt * scrapTouch) / 100;
      const totalFineCredited = fineReturned + fineScrapReturned;

      await Karigar.findByIdAndUpdate(kId, {
        $inc: {
          goldReturned: fineReturned,
          fineGoldBalance: -totalFineCredited,
        },
      });

      await LedgerEntry.create({
        date: updated.returnDate || new Date().toISOString().split("T")[0],
        voucher: updated.jobNo,
        vno: updated.jobNo,
        party: updated.karigarName,
        account: "FINE GOLD RECEIVE A/C",
        particulars: `Finished Gold (${fineReturned}g) & Scrap (${fineScrapReturned.toFixed(3)}g) received for Jobwork ${updated.jobNo}`,
        debit: 0,
        credit: totalFineCredited,
        balance: 0,
        voucherType: "Fine Gold Receive",
      });

      // Post Karigar Labour Payable Ledger
      const labourPercent = Number(updated.labourPercentage) || 0;
      const grossWt = Number(updated.grossWeight) || 0;
      const estimatedLabourAmt = updated.labourBilling?.labourAmount || (grossWt * 100 * labourPercent);

      if (estimatedLabourAmt > 0) {
        await Karigar.findByIdAndUpdate(kId, {
          $inc: { cashBalance: -estimatedLabourAmt },
        });

        await LedgerEntry.create({
          date: updated.returnDate || new Date().toISOString().split("T")[0],
          voucher: updated.jobNo,
          vno: updated.jobNo,
          party: updated.karigarName,
          account: "KARIGAR LABOUR PAYABLE",
          particulars: `Labour charges credited for Jobwork ${updated.jobNo} (${grossWt}g @ ${labourPercent}%)`,
          debit: 0,
          credit: estimatedLabourAmt,
          balance: estimatedLabourAmt,
          voucherType: "Labour Credit",
        });
      }
    }

    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = String(id);
    let query: any = { _id: idStr };
    if (!idStr.match(/^[0-9a-fA-F]{24}$/)) {
      query = { jobNo: idStr };
    }
    const deleted = await Jobwork.findOneAndDelete(query);
    if (!deleted) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }
    res.json({ message: "Jobwork deleted successfully", deleted });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// Inter-Karigar / Sub-Supplier Stage Handover Challan
export const addStageChallan = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const job = await Jobwork.findById(id);
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const count = (job.stageChallans?.length || 0) + 1;
    const challanNo = `CHL-${job.jobNo}-${count}`;

    const newChallan = {
      challanNo,
      stageNo: req.body.stageNo || count,
      fromKarigarId: req.body.fromKarigarId || job.karigarId,
      fromKarigarName: req.body.fromKarigarName || job.karigarName,
      toKarigarId: req.body.toKarigarId || "",
      toKarigarName: req.body.toKarigarName || "",
      stageRole: req.body.stageRole || "Casting to Setting",
      grossWeightSent: Number(req.body.grossWeightSent) || 0,
      netWeightSent: Number(req.body.netWeightSent) || 0,
      touchPurity: Number(req.body.touchPurity) || 91.6,
      fineGoldEquivalent: Number(req.body.fineGoldEquivalent) || 0,
      issuedDate: req.body.issuedDate || new Date().toISOString().split("T")[0],
      status: "Handed Over",
      remarks: req.body.remarks || "",
    };

    job.stageChallans = job.stageChallans || [];
    job.stageChallans.push(newChallan as any);
    await job.save();

    res.json({ message: "Stage handover challan created successfully", challan: newChallan, job });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// Settle Karigar Labour via Cash or Fine Gold
export const settleKarigarLabour = async (req: Request, res: Response): Promise<void> => {
  try {
    const { karigarId, amount, mode, fineGoldGms, narration } = req.body;
    const karigar = await Karigar.findById(karigarId);
    if (!karigar) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    const payAmt = Number(amount) || 0;
    const fineGms = Number(fineGoldGms) || 0;

    if (payAmt > 0) {
      karigar.cashBalance = (karigar.cashBalance || 0) + payAmt;
    }
    if (fineGms > 0) {
      karigar.fineGoldBalance = (karigar.fineGoldBalance || 0) - fineGms;
    }
    await karigar.save();

    await LedgerEntry.create({
      date: new Date().toISOString().split("T")[0],
      voucher: `SETTLE-${Date.now().toString().slice(-6)}`,
      vno: `LAB-${karigar.code}`,
      party: karigar.name,
      account: mode === "FINE_GOLD" ? "FINE GOLD LABOUR SETTLEMENT" : "CASH LABOUR SETTLEMENT",
      particulars: narration || `Labour settled via ${mode} (${payAmt ? '₹' + payAmt : fineGms + 'g Fine'})`,
      debit: payAmt,
      credit: 0,
      balance: karigar.cashBalance,
      voucherType: "Labour Settlement",
    });

    res.json({ message: "Karigar labour settled successfully", karigar });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};
