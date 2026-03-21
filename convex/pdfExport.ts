"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { ConvexError } from "convex/values";

export const generateFormPdf = action({
  args: { token: v.string(), formId: v.id("workHistoryForms") },
  handler: async (ctx, { token, formId }) => {
    // Verify auth
    const session = await ctx.runQuery(internal.authQueries.getSession, { token });
    if (!session) throw new ConvexError("Not authenticated");
    const user = await ctx.runQuery(internal.authQueries.getUserById, { userId: session.userId });
    if (!user) throw new ConvexError("User not found");

    // Get form and related data
    const form = await ctx.runQuery(internal.pdfQueries.getFormWithRelatedData, { formId });
    if (!form) throw new ConvexError("Form not found");

    // Access check
    const isImpersonating = !!session.impersonatedUserId;
    if (form.form.userId !== (isImpersonating ? session.impersonatedUserId : user._id)) {
      if (user.role !== "admin" || isImpersonating) {
        throw new ConvexError("Access denied");
      }
    }

    // Generate PDF using pdfkit
    const PDFDocument = require("pdfkit");
    const doc = new PDFDocument({ margin: 50, size: "letter" });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));

    // Colors
    const primaryBlue = "#1976D2";
    const darkGrey = "#424242";
    const lightGrey = "#F5F5F5";

    // Header
    doc
      .rect(0, 0, doc.page.width, 80)
      .fill(primaryBlue);
    doc
      .fontSize(24)
      .fillColor("white")
      .text("Elevate MRO", 50, 25);
    doc
      .fontSize(10)
      .text("Work History Report", 50, 52);

    doc.moveDown(3);

    // Personal Info
    doc.fillColor(darkGrey).fontSize(16).text("Personal Information", 50);
    doc.moveDown(0.5);
    doc.fontSize(10);

    if (form.form.firstName || form.form.lastName) {
      doc.text(`Name: ${form.form.firstName || ""} ${form.form.lastName || ""}`);
    }
    if (form.form.email) doc.text(`Email: ${form.form.email}`);
    if (form.form.roleTitle) doc.text(`Role: ${form.form.roleTitle}`);
    if (form.form.dateOfHire) doc.text(`Date of Hire: ${form.form.dateOfHire}`);
    if (form.form.apCertificateNumber) doc.text(`A&P Certificate: ${form.form.apCertificateNumber}`);
    if (form.form.iaStatus) doc.text(`IA Status: ${form.form.iaStatus}`);
    if (form.form.employmentScope) doc.text(`Employment Scope: ${form.form.employmentScope}`);

    doc.moveDown(1);

    // Experience Summary
    doc.fontSize(16).fillColor(primaryBlue).text("Experience Summary");
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor(darkGrey);
    doc.text(`Employment Records: ${form.employment.length}`);
    doc.text(`Airframe Types: ${form.airframe.length}`);
    doc.text(`Powerplant Types: ${form.powerplant.length}`);
    doc.text(`Avionics Types: ${form.avionics.length}`);

    doc.moveDown(1);

    // Employment History
    if (form.employment.length > 0) {
      doc.fontSize(16).fillColor(primaryBlue).text("Employment History");
      doc.moveDown(0.5);

      for (const emp of form.employment) {
        doc.fontSize(11).fillColor(darkGrey);
        doc.text(`${emp.companyName || "Unknown"} - ${emp.positionTitle || "Unknown"}`);
        doc.fontSize(9).fillColor("#666");
        if (emp.startDate) {
          doc.text(`${emp.startDate} - ${emp.endDate || "Present"}`);
        }
        if (emp.operationCategory) doc.text(`Category: ${emp.operationCategory.replace(/_/g, " ")}`);
        if (emp.workAddress) doc.text(`Location: ${emp.workAddress}`);
        if (emp.responsibilities) {
          doc.moveDown(0.3);
          doc.fontSize(9).text(emp.responsibilities, { width: 500 });
        }
        doc.moveDown(0.8);
      }
    }

    // Aircraft Experience
    const allExperience = [
      ...form.airframe.map((e: any) => ({
        ...e,
        type: "Airframe",
        make: e.aircraftMake,
        model: e.aircraftModel,
        series: e.aircraftSeries,
      })),
      ...form.powerplant.map((e: any) => ({
        ...e,
        type: "Powerplant",
        make: e.powerplantMake,
        model: e.powerplantModel,
        series: e.powerplantSeries,
      })),
      ...form.avionics.map((e: any) => ({
        ...e,
        type: "Avionics",
        make: e.avionicsMake,
        model: e.avionicsModel,
        series: e.avionicsSeries,
      })),
    ];

    if (allExperience.length > 0) {
      doc.addPage();
      doc.fontSize(16).fillColor(primaryBlue).text("Aircraft Experience");
      doc.moveDown(0.5);

      for (const exp of allExperience) {
        doc.fontSize(11).fillColor(darkGrey);
        doc.text(`[${exp.type}] ${exp.make || ""} ${exp.model || ""} ${exp.series || ""}`.trim());
        doc.fontSize(9).fillColor("#666");
        const years = exp.yearsExperience || 0;
        const months = exp.monthsExperience || 0;
        if (years || months) doc.text(`Experience: ${years}y ${months}m`);
        doc.moveDown(0.6);
      }
    }

    // Footer
    doc.fontSize(8).fillColor("#999");
    doc.text(
      `Generated: ${new Date().toISOString().split("T")[0]}`,
      50,
      doc.page.height - 50
    );

    doc.end();

    // Wait for PDF to complete
    const pdfBuffer = await new Promise<Buffer>((resolve) => {
      doc.on("end", () => resolve(Buffer.concat(chunks)));
    });

    // Store in Convex storage
    const blob = new Blob([pdfBuffer], { type: "application/pdf" });
    const storageId = await ctx.storage.store(blob);
    const url = await ctx.storage.getUrl(storageId);

    // Build filename
    const firstName = form.form.firstName || "Unknown";
    const lastName = form.form.lastName || "User";
    const dateStr = new Date().toISOString().split("T")[0];
    const filename = `${firstName}_${lastName}_EMRO_Work_History_${dateStr}.pdf`;

    return {
      storageId,
      url,
      filename,
    };
  },
});
