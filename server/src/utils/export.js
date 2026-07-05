/**
 * Generic CSV/JSON export helper.
 */
function exportCSV(res, filename, columns, data) {
  const BOM = "﻿"; // UTF-8 BOM for Excel compatibility
  const header = columns.map((c) => `"${c.label}"`).join(",");
  const rows = data.map((row) =>
    columns
      .map((c) => {
        let val = row[c.key] ?? "";
        if (val === true) val = "是";
        if (val === false) val = "否";
        val = String(val).replace(/"/g, '""');
        return `"${val}"`;
      })
      .join(","),
  );
  const csv = BOM + [header, ...rows].join("\n");

  // Encode filename for HTTP header (ASCII only)
  const safeFilename = encodeURIComponent(filename);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename*=UTF-8''${safeFilename}`,
  );
  res.send(csv);
}

function exportJSON(res, filename, data) {
  const safeFilename = encodeURIComponent(filename);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename*=UTF-8''${safeFilename}`,
  );
  res.json({ exportTime: new Date().toISOString(), count: data.length, data });
}

module.exports = { exportCSV, exportJSON };
