import { useMemo, useState } from "react";

function formatFinalScore(student) {
  const rawFields = [
    student.firstTerm,
    student.midTerm,
    student.secondTerm,
  ];

  const nums = rawFields.map((val) =>
    val === "" || val === null || val === undefined ? NaN : Number(val)
  );

  if (nums.some((n) => Number.isNaN(n))) {
    return { finalScore: null, status: "بانتظار الرصد" };
  }

  const avg = (nums[0] + nums[1] + nums[2]) / 3;
  const roundedOneDecimal = Number(avg.toFixed(1));
  const finalScore = Number.isInteger(roundedOneDecimal)
    ? Number(roundedOneDecimal.toFixed(0))
    : roundedOneDecimal;

  return {
    finalScore,
    status: finalScore >= 50 ? "ناجح" : "راسب",
  };
}

export default function CheckGradeCard({ students = [] }) {
  const [codeInput, setCodeInput] = useState("");
  const [searchedCode, setSearchedCode] = useState("");
  const [searched, setSearched] = useState(false);

  const handleSearch = (e) => {
    e.preventDefault();
    setSearchedCode(codeInput.trim().toLowerCase());
    setSearched(true);
  };

  const matchedStudent = useMemo(() => {
    if (!searchedCode) return null;
    const list = Array.isArray(students) ? students : [];
    return (
      list.find((item) => {
        const possibleCode =
          item?.studentCode ?? item?.code ?? item?.studentId ?? "";
        return String(possibleCode).trim().toLowerCase() === searchedCode;
      }) || null
    );
  }, [students, searchedCode]);

  const summary = matchedStudent ? formatFinalScore(matchedStudent) : null;

  return (
 <div
      className="account-card"
      dir="rtl"
      style={{ marginTop: 16, padding: 16 }}
    >
      <h3>اعرف درجتك</h3>

      <form
        onSubmit={handleSearch}
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          flexWrap: "wrap",
          marginTop: 12,
          marginBottom: 16,
        }}
      >
        <input
          type="text"
          placeholder="أدخل رمز الطالب (مثال: ARS200)"
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          style={{
            flex: "1 1 220px",
            maxWidth: 280,
            padding: "10px 14px",
            fontSize: "14px",
            fontWeight: 600,
            letterSpacing: "0.5px",
            color: "#0f172a",
            backgroundColor: "#f8fafc",
            border: "1.5px solid #cbd5e1",
            borderRadius: 10,
            outline: "none",
            transition: "border-color 0.2s, box-shadow 0.2s, background-color 0.2s",
          }}
          onFocus={(e) => {
            e.target.style.borderColor = "#1e3a8a";
            e.target.style.backgroundColor = "#ffffff";
            e.target.style.boxShadow = "0 0 0 3px rgba(30, 58, 138, 0.14)";
          }}
          onBlur={(e) => {
            e.target.style.borderColor = "#cbd5e1";
            e.target.style.backgroundColor = "#f8fafc";
            e.target.style.boxShadow = "none";
          }}
        />

        <button
          type="submit"
          style={{
            padding: "10px 20px",
            fontSize: "14px",
            fontWeight: 700,
            color: "#ffffff",
            backgroundColor: "#1e3a8a",
            border: "none",
            borderRadius: 10,
            cursor: "pointer",
            boxShadow: "0 2px 6px rgba(30, 58, 138, 0.25)",
            transition: "background-color 0.2s, transform 0.15s",
            whiteSpace: "nowrap",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = "#172554";
            e.currentTarget.style.transform = "translateY(-1px)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = "#1e3a8a";
            e.currentTarget.style.transform = "translateY(0)";
          }}
          onMouseDown={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
          }}
        >
          عرض النتيجة
        </button>
      </form>

      {searched && !matchedStudent && (
        <p style={{ color: "#dc2626", fontWeight: "bold", marginTop: 10 }}>
          لم يتم العثور على طالب بهذا الرمز. تحقق من الرمز أو من إضافة الطالب في لوحة المدير.
        </p>
      )}

      {matchedStudent && summary && (
        <div style={{ marginTop: 14 }}>
          <p>
            <strong>اسم الطالب:</strong>{" "}
            {matchedStudent.studentName || matchedStudent.name || "—"}
          </p>
          <p>
            <strong>رمز الطالب:</strong>{" "}
            {matchedStudent.studentCode ?? matchedStudent.code ?? codeInput}
          </p>

          <div style={{ overflowX: "auto", marginTop: 10 }}>
            <table
              border="1"
              cellPadding="8"
              style={{ width: "100%", borderCollapse: "collapse" }}
            >
              <thead>
                <tr>
                  <th>الفصل الأول</th>
                  <th>نصف السنة</th>
                  <th>الفصل الثاني</th>
                  <th>النتيجة النهائية</th>
                  <th>الحالة</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    {matchedStudent.firstTerm === "" ||
                    matchedStudent.firstTerm === null ||
                    matchedStudent.firstTerm === undefined
                      ? "—"
                      : matchedStudent.firstTerm}
                  </td>
                  <td>
                    {matchedStudent.midTerm === "" ||
                    matchedStudent.midTerm === null ||
                    matchedStudent.midTerm === undefined
                      ? "—"
                      : matchedStudent.midTerm}
                  </td>
                  <td>
                    {matchedStudent.secondTerm === "" ||
                    matchedStudent.secondTerm === null ||
                    matchedStudent.secondTerm === undefined
                      ? "—"
                      : matchedStudent.secondTerm}
                  </td>
                  <td>
                    <strong>
                      {summary.finalScore !== null ? summary.finalScore : "—"}
                    </strong>
                  </td>
                  <td>
                    <strong
                      style={{
                        color:
                          summary.status === "ناجح"
                            ? "#15803d"
                            : summary.status === "راسب"
                            ? "#dc2626"
                            : "#8a6200",
                      }}
                    >
                      {summary.status}
                    </strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}