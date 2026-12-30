import { useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

function calculateFinalResult(firstTerm, midTerm, secondTerm) {
  const f1 =
    firstTerm === "" || firstTerm === null || firstTerm === undefined
      ? NaN
      : Number(firstTerm);
  const mid =
    midTerm === "" || midTerm === null || midTerm === undefined
      ? NaN
      : Number(midTerm);
  const f2 =
    secondTerm === "" || secondTerm === null || secondTerm === undefined
      ? NaN
      : Number(secondTerm);

  if ([f1, mid, f2].some((n) => Number.isNaN(n))) {
    return { finalScore: null, status: "بانتظار الرصد" };
  }

  const avg = Number(((f1 + mid + f2) / 3).toFixed(1));
  return {
    finalScore: avg,
    status: avg >= 50 ? "ناجح" : "راسب",
  };
}

function generateStudentCode() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let randomPart = "";
  for (let i = 0; i < 3; i++) {
    randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `ars${randomPart}`;
}

export default function StudentGradesManager({ students = [], loading = false, onChangeStudents }) {
  const [savingMessage, setSavingMessage] = useState("");

  const toDbRow = (student) => ({
    id: String(student.id),
    student_name: student.studentName,
    student_code: student.studentCode,
    section: student.section || "A",
    first_term: student.firstTerm === "" || student.firstTerm === null || student.firstTerm === undefined ? null : Number(student.firstTerm),
    mid_term: student.midTerm === "" || student.midTerm === null || student.midTerm === undefined ? null : Number(student.midTerm),
    second_term: student.secondTerm === "" || student.secondTerm === null || student.secondTerm === undefined ? null : Number(student.secondTerm),
    updated_at: new Date().toISOString(),
  });

  const saveOneToSupabase = async (student) => {
    setSavingMessage("جاري الحفظ في Supabase...");
    const { error } = await supabase
      .from("student_grades")
      .upsert(toDbRow(student), { onConflict: "id" });

    if (error) {
      setSavingMessage("");
      console.error("Save grade error:", error.message);
      alert("تعذر الحفظ في قاعدة البيانات: " + error.message);
      return false;
    }
    setSavingMessage("تم الحفظ في Supabase ✅");
    setTimeout(() => setSavingMessage(""), 2500);
    return true;
  };

  const saveManyToSupabase = async (rows) => {
    if (!rows || rows.length === 0) return true;
    setSavingMessage(`جاري حفظ ${rows.length} طالب في Supabase...`);
    const { error } = await supabase
      .from("student_grades")
      .upsert(rows.map(toDbRow), { onConflict: "id" });

    if (error) {
      setSavingMessage("");
      console.error("Bulk save error:", error.message);
      alert("تعذر حفظ الطلاب المستوردين في Supabase: " + error.message);
      return false;
    }
    setSavingMessage(`تم حفظ ${rows.length} طالب في Supabase ✅`);
    return true;
  };

  const deleteFromSupabase = async (id) => {
    setSavingMessage("جاري الحذف من Supabase...");
    const { error } = await supabase
      .from("student_grades")
      .delete()
      .eq("id", String(id));

    if (error) {
      setSavingMessage("");
      console.error("Delete grade error:", error.message);
      alert("تعذر الحذف من قاعدة البيانات: " + error.message);
      return false;
    }
    setSavingMessage("تم الحذف من Supabase ✅");
    setTimeout(() => setSavingMessage(""), 2500);
    return true;
  };
  const [studentName, setStudentName] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [firstTerm, setFirstTerm] = useState("");
  const [midTerm, setMidTerm] = useState("");
  const [secondTerm, setSecondTerm] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [previewRows, setPreviewRows] = useState([]);

  const liveResult = useMemo(
    () => calculateFinalResult(firstTerm, midTerm, secondTerm),
    [firstTerm, midTerm, secondTerm]
  );

  const handleAddStudent = async (e) => {
    e.preventDefault();
    if (!studentName.trim()) return;

    const code = studentCode.trim() || generateStudentCode(students.length);

    const newStudent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      studentName: studentName.trim(),
      studentCode: code,
      section: importSection || "A",
      firstTerm: firstTerm === "" ? "" : Number(firstTerm),
      midTerm: midTerm === "" ? "" : Number(midTerm),
      secondTerm: secondTerm === "" ? "" : Number(secondTerm),
    };

    const ok = await saveOneToSupabase(newStudent);
    if (!ok) return;
    onChangeStudents?.([...students, newStudent]);
    setStudentName("");
    setStudentCode("");
    setFirstTerm("");
    setMidTerm("");
    setSecondTerm("");
  };

  const handleFieldUpdate = (id, field, value) => {
    let updatedRow = null;
    const updated = students.map((row) => {
      if (row.id !== id) return row;
      const nextValue =
        field === "studentName" || field === "studentCode" || field === "section"
          ? value
          : value === ""
          ? ""
          : Number(value);
      updatedRow = { ...row, [field]: nextValue };
      return updatedRow;
    });
    onChangeStudents?.(updated);
    if (field === "section" && updatedRow) {
      saveOneToSupabase(updatedRow);
    }
  };

  const handleDeleteStudent = async (id) => {
    const ok = await deleteFromSupabase(id);
    if (!ok) return;
    onChangeStudents?.(students.filter((row) => row.id !== id));
  };

  const parseLinesToRows = (rawText) => {
    const lines = rawText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const rows = [];
    lines.forEach((line, idx) => {
      if (/اسم الطالب|الفصل الأول|نصف السنة|الفصل الثاني|النتيجة النهائية/i.test(line)) {
        return;
      }

      const parts = line
        .split(/[,،|\t;]+/)
        .map((p) => p.trim())
        .filter(Boolean);

      if (parts.length === 0) return;

      const name = parts[0];
      const hasExplicitCode =
        parts.length >= 2 && Number.isNaN(Number(parts[1])) ? parts[1] : "";
      const numericScores = parts.filter((p) => !Number.isNaN(Number(p)));

      rows.push({
        id: `imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        studentName: name,
        studentCode: hasExplicitCode || generateStudentCode(students.length + idx),
        firstTerm: numericScores[0] !== undefined ? Number(numericScores[0]) : "",
        midTerm: numericScores[1] !== undefined ? Number(numericScores[1]) : "",
        secondTerm: numericScores[2] !== undefined ? Number(numericScores[2]) : "",
      });
    });

    return rows;
  };

  const handleFileImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportMessage("");
    setPreviewRows([]);

    const ext = file.name.split(".").pop()?.toLowerCase();

    try {
      if (ext === "csv" || ext === "txt") {
        const text = await file.text();
        const rows = parseLinesToRows(text);
        setPreviewRows(rows);
        setImportMessage(`تمت قراءة ${rows.length} سجل. راجع المعاينة ثم اعتمد الإضافة.`);
        return;
      }

      if (ext === "xlsx" || ext === "xls") {
        const XLSX = await import("xlsx");
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonRows = XLSX.utils.sheet_to_json(firstSheet, { defval: "" });

        const rows = jsonRows
          .map((r, idx) => {
            const name =
              r["اسم الطالب"] ||
              r["الطالب"] ||
              r["الاسم"] ||
              r["name"] ||
              Object.values(r)[0] ||
              "";
            if (!String(name).trim()) return null;

            return {
              id: `xls-${Date.now()}-${idx}`,
              studentName: String(name).trim(),
              studentCode:
                String(r["رمز الطالب"] || r["الرمز"] || r["code"] || "").trim() ||
                generateStudentCode(students.length + idx),
              firstTerm:
                r["الفصل الأول"] !== "" && r["الفصل الأول"] !== undefined
                  ? Number(r["الفصل الأول"])
                  : "",
              midTerm:
                r["نصف السنة"] !== "" && r["نصف السنة"] !== undefined
                  ? Number(r["نصف السنة"])
                  : "",
              secondTerm:
                r["الفصل الثاني"] !== "" && r["الفصل الثاني"] !== undefined
                  ? Number(r["الفصل الثاني"])
                  : "",
            };
          })
          .filter(Boolean);

        setPreviewRows(rows);
        setImportMessage(`تمت قراءة ${rows.length} طالب من ملف Excel. راجع المعاينة ثم اعتمد الإضافة.`);
        return;
      }

      if (ext === "docx") {
        const mammoth = await import("mammoth");
        const buffer = await file.arrayBuffer();
        const { value } = await mammoth.extractRawText({ arrayBuffer: buffer });
        const rows = parseLinesToRows(value);
        setPreviewRows(rows);
        setImportMessage(`تم استخراج ${rows.length} سجل من ملف Word. راجع المعاينة ثم اعتمد الإضافة.`);
        return;
      }

      if (ext === "pdf") {
        const pdfjsLib = await import("pdfjs-dist");
        const buffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
        let fullText = "";
        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          fullText += content.items.map((item) => item.str).join(" ") + "\n";
        }
        const rows = parseLinesToRows(fullText);
        setPreviewRows(rows);
        setImportMessage(`تم استخراج ${rows.length} سطر من ملف PDF. راجع المعاينة ثم اعتمد الإضافة.`);
        return;
      }

      setImportMessage("يرجى اختيار ملف بصيغة Excel أو CSV أو Word أو PDF.");
    } catch (err) {
      setImportMessage(`تعذر قراءة الملف: ${err.message}`);
    } finally {
      e.target.value = "";
    }
  };

const generateRandomStudentCode = (existingCodesSet) => {
 const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let code = "";
  let attempts = 0;

  do {
    let randomPart = "";
    for (let i = 0; i < 3; i++) {
      randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    code = `ars${randomPart}`;
    attempts++;
  } while (existingCodesSet.has(code.toLowerCase()) && attempts < 200);

  existingCodesSet.add(code.toLowerCase());
  return code;
};
const handleConfirmImport = async () => {
    if (previewRows.length === 0) return;

    const usedCodes = new Set(
      students
        .map((s) => String(s.studentCode || "").trim().toLowerCase())
        .filter(Boolean)
    );

    const preparedRows = previewRows.map((row, idx) => ({
      ...row,
      id: row.id || `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      studentCode: generateRandomStudentCode(usedCodes),
      section: String(importSection || row.section || "A").toUpperCase(),
    }));

    const ok = await saveManyToSupabase(preparedRows);
    if (!ok) return;

    onChangeStudents?.([...students, ...preparedRows]);
    setPreviewRows([]);
    setImportMessage(`تمت إضافة وحفظ ${preparedRows.length} طالب في Supabase بنجاح.`);
  };
const [selectedSection, setSelectedSection] = useState("ALL");
  const [importSection, setImportSection] = useState("A");

  const filteredStudents = students
    .filter((row) => {
      const matchesSection =
        selectedSection === "ALL" ||
        String(row.section || "A").toUpperCase() === selectedSection;
      if (!matchesSection) return false;

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        String(row.studentName || "").toLowerCase().includes(q) ||
        String(row.studentCode || "").toLowerCase().includes(q) ||
        String(row.section || "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) =>
      String(a.studentName || "").localeCompare(String(b.studentName || ""), ["ar", "en"], {
        sensitivity: "base",
      })
    );

  const handleExportPDF = () => {
    const sourceList = filteredStudents.length > 0 ? filteredStudents : students;
    if (!sourceList || sourceList.length === 0) {
      alert("لا توجد بيانات لتصديرها إلى PDF.");
      return;
    }

    const sectionLine =
      selectedSection === "ALL"
        ? "Section:__________"
        : `Section: ${selectedSection} __________`;

    const rowsHtml = sourceList
      .map((s, index) => {
        const res = calculateFinalResult(s.firstTerm, s.midTerm, s.secondTerm);
        const f1 = s.firstTerm === "" || s.firstTerm === undefined ? "—" : s.firstTerm;
        const mid = s.midTerm === "" || s.midTerm === undefined ? "—" : s.midTerm;
        const f2 = s.secondTerm === "" || s.secondTerm === undefined ? "—" : s.secondTerm;
        const finalScore = res.finalScore !== null ? res.finalScore : "—";
        const statusColor =
          res.status === "ناجح"
            ? "#15803d"
            : res.status === "راسب"
            ? "#dc2626"
            : "#8a6200";

        return `
          <tr>
            <td>${index + 1}</td>
            <td>${String(s.studentName || "—")}</td>
            <td>${String(s.studentCode || "—")}</td>
            <td>${String(s.section || "A")}</td>
            <td>${f1}</td>
            <td>${mid}</td>
            <td>${f2}</td>
            <td><strong>${finalScore}</strong></td>
            <td style="color: ${statusColor}; font-weight: bold;">${res.status}</td>
          </tr>
        `;
      })
      .join("");

    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) {
      alert("يرجى السماح للنوافذ المنبثقة (Pop-ups) لتصدير ملف PDF.");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="UTF-8" />
        <title>تقرير نتائج الطلاب - Active Zed</title>
        <style>
          body {
            font-family: "Segoe UI", Tahoma, Arial, sans-serif;
            direction: rtl;
            margin: 24px;
            color: #111827;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2px solid #1e3a8a;
            padding-bottom: 12px;
            margin-bottom: 14px;
          }
          .header h1 {
            margin: 0;
            font-size: 20px;
            color: #1e3a8a;
          }
          .header p {
            margin: 4px 0 0;
            font-size: 13px;
            color: #4b5563;
          }
          .meta-bar {
            direction: ltr;
            text-align: left;
            font-family: "Segoe UI", Tahoma, Arial, sans-serif;
            font-size: 14px;
            font-weight: 700;
            color: #0f172a;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 8px 14px;
            margin-bottom: 16px;
            white-space: pre;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 13px;
          }
          th, td {
            border: 1px solid #cbd5e1;
            padding: 8px 10px;
            text-align: center;
          }
          th {
            background-color: #f1f5f9;
            color: #0f172a;
            font-weight: bold;
          }
          tr:nth-child(even) {
            background-color: #f8fafc;
          }
          .footer-stamp {
            margin-top: 34px;
            padding-top: 14px;
            display: flex;
            justify-content: flex-end;
          }
          .stamp-box {
            min-width: 220px;
            text-align: center;
            font-size: 15px;
            font-weight: 700;
            color: #111827;
            border-top: 1px dashed #64748b;
            padding-top: 10px;
          }
          @media print {
            body {
              margin: 12px;
            }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1>Active Zed — كشف نتائج الطلاب</h1>
            <p>إجمالي الطلاب في الكشف: ${sourceList.length}</p>
          </div>
          <div>
            <p>تاريخ التصدير: ${new Date().toLocaleDateString("ar-IQ")}</p>
          </div>
        </div>

        <div class="meta-bar">Subject Teacher : Ahmed Ali Saoud           ${sectionLine}</div>

        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>اسم الطالب</th>
              <th>رمز الطالب</th>
              <th>الشعبة</th>
              <th>الفصل الأول</th>
              <th>نصف السنة</th>
              <th>الفصل الثاني</th>
              <th>النتيجة النهائية</th>
              <th>الحالة</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="footer-stamp">
          <div class="stamp-box">ختم وتوقيع الادارة</div>
        </div>

        <script>
          window.onload = function () {
            window.focus();
            window.print();
          };
        </script>
      </body>
      </html>
    `);

    printWindow.document.close();
  };
  return (
    <div className="grades-manager" dir="rtl">
      <h2>إضافة الطلاب ودرجاتهم</h2>
      {savingMessage && (
        <p style={{ color: "#15803d", fontWeight: "bold", margin: "6px 0" }}>
          {savingMessage}
        </p>
      )}

      {/* استيراد ملفات Excel / Word / PDF */}
      <div className="admin-course-form">
        <h3>استيراد من ملف (Excel / Word / PDF)</h3>
        <input
          type="file"
          accept=".xlsx,.xls,.csv,.docx,.pdf,.txt"
          onChange={handleFileImport}
        />
        {importMessage && <p>{importMessage}</p>}

     {previewRows.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <h4>معاينة قبل الإضافة ({previewRows.length})</h4>
            <div style={{ overflowX: "auto" }}>
              <table border="1" cellPadding="8" style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th>اسم الطالب</th>
                    <th>رمز الطالب</th>
                    <th>الفصل الأول</th>
                    <th>نصف السنة</th>
                    <th>الفصل الثاني</th>
                    <th>النتيجة النهائية (من 100)</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((r) => {
                    const res = calculateFinalResult(r.firstTerm, r.midTerm, r.secondTerm);
                    return (
                      <tr key={r.id}>
                        <td>{r.studentName}</td>
                        <td>{r.studentCode}</td>
                        <td>{r.firstTerm === "" ? "—" : r.firstTerm}</td>
                        <td>{r.midTerm === "" ? "—" : r.midTerm}</td>
                        <td>{r.secondTerm === "" ? "—" : r.secondTerm}</td>
                        <td>
                          <strong>{res.finalScore !== null ? res.finalScore : "—"}</strong>
                        </td>
                        <td>{res.status}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div
              style={{
                marginTop: 10,
                display: "flex",
                gap: 10,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <label style={{ fontWeight: "bold", fontSize: 14 }}>
                إضافة الدفعة إلى شعبة:
                <select
                  value={importSection}
                  onChange={(e) => setImportSection(e.target.value)}
                  style={{ marginRight: 8, padding: "6px 10px", borderRadius: 6 }}
                >
                  <option value="A">شعبة A</option>
                  <option value="B">شعبة B</option>
                  <option value="C">شعبة C</option>
                  <option value="D">شعبة D</option>
                </select>
              </label>

              <button type="button" onClick={handleConfirmImport}>
                اعتماد وإضافة للجدول
              </button>
            </div>
          </div>
        )}
      </div>
      {/* نموذج إضافة طالب ودرجاته */}
      <form className="admin-course-form" onSubmit={handleAddStudent}>
        <h3>إضافة طالب جديد</h3>

        <label>اسم الطالب</label>
        <input
          type="text"
          placeholder="اكتب اسم الطالب"
          value={studentName}
          onChange={(e) => setStudentName(e.target.value)}
          required
        />

        <label>رمز الطالب (اختياري — يُولّد تلقائياً إذا تُرك فارغاً)</label>
        <input
          type="text"
          placeholder="مثال: AZ-101"
          value={studentCode}
          onChange={(e) => setStudentCode(e.target.value)}
        />

        <label>الفصل الأول</label>
        <input
          type="number"
          min="0"
          max="100"
          step="0.5"
          placeholder="0 - 100"
          value={firstTerm}
          onChange={(e) => setFirstTerm(e.target.value)}
        />

        <label>نصف السنة</label>
        <input
          type="number"
          min="0"
          max="100"
          step="0.5"
          placeholder="0 - 100"
          value={midTerm}
          onChange={(e) => setMidTerm(e.target.value)}
        />

        <label>الفصل الثاني</label>
        <input
          type="number"
          min="0"
          max="100"
          step="0.5"
          placeholder="0 - 100"
          value={secondTerm}
          onChange={(e) => setSecondTerm(e.target.value)}
        />

       <label>النتيجة النهائية</label>
<input
  type="text"
  readOnly
  value={liveResult.finalScore !== null ? String(liveResult.finalScore) : "—"}
/>

        <button type="submit">إضافة الطالب</button>
      </form>

     {/* بحث في الجدول */}
      <div
        style={{
          margin: "16px 0",
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <input
          type="text"
          placeholder="ابحث باسم الطالب أو رمز الطالب..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <button
          type="button"
      onClick={handleExportPDF}
          style={{
            padding: "8px 16px",
            borderRadius: 8,
            cursor: "pointer",
            backgroundColor: "#b91c1c",
            color: "#fff",
            border: "none",
            fontWeight: "bold",
          }}
        >
          تصدير PDF 📄
        </button>
      </div>

      {/* أزرار تصفية الشعب A, B, C, D */}
      <div
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <span style={{ fontWeight: "bold", fontSize: 14 }}>الشعبة:</span>
        {[
          { key: "ALL", label: "الكل" },
          { key: "A", label: "شعبة A" },
          { key: "B", label: "شعبة B" },
          { key: "C", label: "شعبة C" },
          { key: "D", label: "شعبة D" },
        ].map((sec) => {
          const active = selectedSection === sec.key;
          return (
            <button
              key={sec.key}
              type="button"
              onClick={() => setSelectedSection(sec.key)}
              style={{
                padding: "6px 14px",
                borderRadius: 8,
                cursor: "pointer",
                fontWeight: "bold",
                border: active ? "1.5px solid #1e3a8a" : "1px solid #cbd5e1",
                backgroundColor: active ? "#1e3a8a" : "#f8fafc",
                color: active ? "#ffffff" : "#0f172a",
              }}
            >
              {sec.label}
            </button>
          );
        })}
      </div>

      {/* جدول الطلاب والدرجات */}
      <div style={{ overflowX: "auto", paddingBottom: 90 }}>
        <table border="1" cellPadding="8" style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th>اسم الطالب</th>
              <th>رمز الطالب</th>
              <th>الشعبة</th>
              <th>الفصل الأول</th>
              <th>نصف السنة</th>
              <th>الفصل الثاني</th>
              <th>النتيجة النهائية (من 100)</th>
              <th>الحالة</th>
              <th>حذف</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="9" style={{ textAlign: "center" }}>
                  جاري تحميل بيانات الطلاب من Supabase...
                </td>
              </tr>
            ) : filteredStudents.length === 0 ? (
              <tr>
                <td colSpan="9" style={{ textAlign: "center" }}>
                  لا توجد بيانات طلاب حالياً.
                </td>
              </tr>
            ) : (
              filteredStudents.map((row) => {
                const res = calculateFinalResult(row.firstTerm, row.midTerm, row.secondTerm);
                return (
                  <tr key={row.id}>
                    <td>
                      <input
                        type="text"
                        value={row.studentName}
                        onChange={(e) =>
                          handleFieldUpdate(row.id, "studentName", e.target.value)
                        }
                        onBlur={() => saveOneToSupabase(row)}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        value={row.studentCode}
                        onChange={(e) =>
                          handleFieldUpdate(row.id, "studentCode", e.target.value)
                        }
                        onBlur={() => saveOneToSupabase(row)}
                        style={{ width: 95 }}
                      />
                    </td>
                    <td>
                      <select
                        value={row.section || "A"}
                        onChange={(e) =>
                          handleFieldUpdate(row.id, "section", e.target.value)
                        }
                        style={{ padding: "4px 6px", borderRadius: 6 }}
                      >
                        <option value="A">A</option>
                        <option value="B">B</option>
                        <option value="C">C</option>
                        <option value="D">D</option>
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={row.firstTerm}
                        onChange={(e) =>
                          handleFieldUpdate(row.id, "firstTerm", e.target.value)
                        }
                        onBlur={() => saveOneToSupabase(row)}
                        style={{ width: 80 }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={row.midTerm}
                        onChange={(e) =>
                          handleFieldUpdate(row.id, "midTerm", e.target.value)
                        }
                        onBlur={() => saveOneToSupabase(row)}
                        style={{ width: 80 }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={row.secondTerm}
                        onChange={(e) =>
                          handleFieldUpdate(row.id, "secondTerm", e.target.value)
                        }
                        onBlur={() => saveOneToSupabase(row)}
                        style={{ width: 80 }}
                      />
                    </td>
                    <td>
  <strong>{res.finalScore !== null ? res.finalScore : "—"}</strong>
</td>
                    <td>
                      <strong
                        style={{
                          color:
                            res.status === "ناجح"
                              ? "#15803d"
                              : res.status === "راسب"
                              ? "#dc2626"
                              : "#8a6200",
                        }}
                      >
                        {res.status}
                      </strong>
                    </td>
                    <td>
                      <button type="button" onClick={() => handleDeleteStudent(row.id)}>
                        حذف
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}