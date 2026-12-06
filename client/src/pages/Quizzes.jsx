import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import BackButton from "../components/BackButton";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { ServerUrl } from "../App";
import axios from "axios";
import toast from "react-hot-toast";
import {
  FaTasks,
  FaPlay,
  FaHistory,
  FaClock,
  FaCheckCircle,
  FaHandSparkles,
  FaRedo,
} from "react-icons/fa";
import { BsShieldCheck } from "react-icons/bs";
import { CardGridSkeleton } from "../components/SkeletonLoader";
import { useTranslation } from "react-i18next";

const SAMPLE_TOPICS = [
  "Sampling Techniques & Estimation",
  "National Accounts & GDP Compilation",
  "Price Statistics & CPI Compilation",
  "Labour & Employment Statistics (PLFS)",
  "Statistical Computing & Automated Survey Data Processing",
  "Data Quality Assurance & NQAF",
  "Data Privacy, Ethics & Anonymization",
];

const Quizzes = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const currentUserId = useSelector((state) => state.user?.userData?._id);
  const [activeTab, setActiveTab] = useState("explore");
  const [quizzes, setQuizzes] = useState([]);
  const [myAttempts, setMyAttempts] = useState([]);
  const [loading, setLoading] = useState(true);

  const getMatchingAttempts = (targetId, targetTitle) => {
    const normId = String(targetId || "");
    const normTitle = (targetTitle || "").trim().toLowerCase();

    return (myAttempts || []).filter((att) => {
      if (att.userId && currentUserId && String(att.userId) !== String(currentUserId)) {
        return false;
      }
      const attQuizId = String(
        (att.quizId && typeof att.quizId === "object" ? att.quizId._id : att.quizId) || ""
      );
      if (normId && attQuizId) {
        return normId === attQuizId;
      }
      const attTitle = (att.quizTitle || "").trim().toLowerCase();
      return Boolean(normTitle && attTitle && normTitle === attTitle);
    });
  };

  const isQuizMastered = (quiz) => {
    if (!quiz) return false;
    if (quiz.myAttemptSummary?.isMastered) return true;
    return getMatchingAttempts(quiz._id, quiz.title).some((att) => {
      const score = Math.max(Number(att.score ?? 0), Number(att.accuracy ?? 0));
      return score >= 75;
    });
  };

  const getLatestAttemptForQuiz = (quiz) => {
    const matches = getMatchingAttempts(quiz?._id, quiz?.title);
    return matches.length > 0 ? matches[0] : null;
  };

  const availableQuizzes = (quizzes || []).filter((quiz) => !isQuizMastered(quiz));
  const masteredQuizzesCount = (quizzes || []).filter((quiz) => isQuizMastered(quiz)).length;

  const [showGenModal, setShowGenModal] = useState(false);
  const [topic, setTopic] = useState(SAMPLE_TOPICS[0]);
  const [customTopic, setCustomTopic] = useState("");
  const [domain] = useState("Statistical Competencies");
  const [difficulty, setDifficulty] = useState("Medium");
  const [numQuestions, setNumQuestions] = useState(5);
  const [genLoading, setGenLoading] = useState(false);

  const fetchQuizzesAndAttempts = async () => {
    if (!currentUserId) return;
    try {
      const [qRes, aRes] = await Promise.all([
        axios.get(`${ServerUrl}/api/quizzes/list`, { withCredentials: true }),
        axios.get(`${ServerUrl}/api/quizzes/history/my-attempts`, {
          withCredentials: true,
        }),
      ]);
      if (qRes.data.success) setQuizzes(qRes.data.quizzes || []);
      if (aRes.data.success) {
        const userOnlyAttempts = (aRes.data.attempts || []).filter(
          (att) => !att.userId || String(att.userId) === String(currentUserId)
        );
        setMyAttempts(userOnlyAttempts);
      }
    } catch (error) {
      console.error("Quizzes fetch error:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQuizzes([]);
    setMyAttempts([]);
    if (!currentUserId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchQuizzesAndAttempts();

    const handleRealtimeSync = () => {
      fetchQuizzesAndAttempts();
    };

    window.addEventListener("assessmentCompleted", handleRealtimeSync);
    window.addEventListener("storage", handleRealtimeSync);
    window.addEventListener("focus", handleRealtimeSync);

    return () => {
      window.removeEventListener("assessmentCompleted", handleRealtimeSync);
      window.removeEventListener("storage", handleRealtimeSync);
      window.removeEventListener("focus", handleRealtimeSync);
    };
  }, [currentUserId]);

  const handleGenerateQuiz = async (e) => {
    e.preventDefault();
    const finalTopic = customTopic.trim() || topic;
    setGenLoading(true);

    try {
      const { data } = await axios.post(
        `${ServerUrl}/api/quizzes/generate`,
        {
          topic: finalTopic,
          domain,
          difficulty,
          numQuestions: Number(numQuestions),
        },
        { withCredentials: true },
      );

      if (data.success && data.quiz) {
        toast.success("AI Quiz successfully created! 🚀");
        setShowGenModal(false);
        navigate(`/quiz/${data.quiz._id}`);
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to generate AI quiz.",
      );
    } finally {
      setGenLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-15 pb-16 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-xs font-bold uppercase tracking-wider mb-2">
              <BsShieldCheck size={13} />
              <span>{t("quiz.badge", "NSSTA Examination Wing")}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              {t("quiz.title", "Official Statistical Assessments & Quizzes")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t("quiz.subtitle", "Benchmark your conceptual mastery, receive instant topic-level diagnostics, and update your competency profile.")}
            </p>
            {masteredQuizzesCount > 0 && (
              <div className="inline-flex items-center gap-1.5 mt-2.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                <FaCheckCircle size={11} className="text-emerald-500 shrink-0" />
                <span>
                  {masteredQuizzesCount} assessment{masteredQuizzesCount > 1 ? "s" : ""} mastered (≥ 75% marks obtained) • Archived from available list
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
              <button
                onClick={() => setActiveTab("explore")}
                className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer ${activeTab === "explore"
                  ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
              >
                {t("quiz.availableTab", "Available Quizzes")} ({availableQuizzes.length})
              </button>
              <button
                onClick={() => setActiveTab("history")}
                className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer ${activeTab === "history"
                  ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
              >
                {t("quiz.historyTab", "My Past Attempts")} ({myAttempts.length})
              </button>
            </div>

            <button
              onClick={() => setShowGenModal(true)}
              className="px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer shrink-0"
            >
              <FaHandSparkles size={12} className="text-amber-300" />
              <span>Generate AI Quiz</span>
            </button>
          </div>
        </div>

        {activeTab === "explore" && (
          <div className="space-y-6">
            {loading ? (
              <CardGridSkeleton count={6} />
            ) : availableQuizzes.length === 0 ? (
              <div className="text-center py-16 px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-xs space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-xs">
                  <FaCheckCircle size={26} />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    {masteredQuizzesCount > 0
                      ? "All Assessments Mastered (75%+ Marks Obtained) 🎓"
                      : "No Assessments Available"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto leading-relaxed">
                    {masteredQuizzesCount > 0
                      ? "You have achieved 75% or higher marks on all completed quizzes! As per MoSPI competency standards, mastered quizzes are omitted from this page. You can review your scores and explanations in My Past Attempts or generate a fresh AI quiz below."
                      : "No assessments currently assigned. Click the button below to generate an on-demand AI assessment tailored to your statistical cadre track."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => setShowGenModal(true)}
                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <FaHandSparkles size={11} className="text-amber-300" />
                    <span>Generate New AI Quiz</span>
                  </button>
                  <button
                    onClick={() => setActiveTab("history")}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    <span>View My Past Attempts ({myAttempts.length})</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {availableQuizzes.map((quiz) => {
                  const isDiag = quiz.isDiagnostic === true;
                  const latestAttempt = getLatestAttemptForQuiz(quiz);
                  const latestScore = latestAttempt
                    ? Number(latestAttempt.score ?? latestAttempt.accuracy ?? 0)
                    : quiz.myAttemptSummary?.latestScore ?? null;
                  const canReattempt = Boolean(
                    (quiz.myAttemptSummary?.canReattempt) ||
                    (latestAttempt && latestScore !== null && latestScore < 75)
                  );
                  return (
                    <div
                      key={quiz._id}
                      className={`border rounded-3xl p-5 shadow-xs transition-all flex flex-col justify-between ${isDiag
                        ? "bg-gradient-to-br from-amber-50/60 via-white to-orange-50/40 dark:from-slate-900 dark:via-amber-950/20 dark:to-slate-900 border-2 border-amber-500/80 dark:border-amber-400/70 shadow-lg hover:shadow-xl hover:scale-[1.01]"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-400"
                        }`}
                    >
                      <div className="space-y-3">
                        {isDiag && (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-[10px] font-black uppercase tracking-wider">
                            <BsShieldCheck size={12} className="text-amber-500 animate-pulse" />
                            <span>Official Cadre Diagnostic Baseline Exam</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <span
                            className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase ${isDiag
                              ? "text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950"
                              : "text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950"
                              }`}
                          >
                            {quiz.domain}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${quiz.difficulty === "Hard"
                              ? "bg-rose-100 text-rose-700"
                              : quiz.difficulty === "Easy"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-700"
                              }`}
                          >
                            {quiz.difficulty}
                          </span>
                        </div>

                        <h4 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-snug">
                          {quiz.title}
                        </h4>

                        <div className="flex items-center gap-4 text-xs text-slate-500">
                          <span className="flex items-center gap-1.5">
                            <FaTasks size={11} className={isDiag ? "text-amber-500" : "text-blue-500"} />
                            <span>{quiz.questions?.length || 5} Questions</span>
                          </span>
                          <span className="flex items-center gap-1.5">
                            <FaClock size={11} className="text-amber-500" />
                            <span>{quiz.timeLimitMinutes || 10} Mins</span>
                          </span>
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-[11px] text-slate-600 dark:text-slate-400">
                          Topic: <strong>{quiz.topic}</strong>
                        </div>

                        {canReattempt && latestScore !== null && (
                          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center justify-between">
                            <span>Last Score: {latestScore}% (&lt; 75%)</span>
                            <span className="uppercase text-[10px]">Reattempt Open</span>
                          </div>
                        )}
                      </div>

                      <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-400">
                          Reattempt allowed &lt; 75%
                        </span>
                        <button
                          onClick={() => navigate(`/quiz/${quiz._id}`)}
                          className={`px-4 py-2 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 hover:shadow-md transition-all cursor-pointer ${isDiag
                            ? "bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 shadow-md"
                            : canReattempt
                              ? "bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700"
                              : "bg-gradient-to-r from-blue-700 to-indigo-700"
                            }`}
                        >
                          {canReattempt ? <FaRedo size={10} /> : <FaPlay size={10} />}
                          <span>
                            {canReattempt
                              ? "Reattempt Quiz"
                              : isDiag
                                ? "Start Diagnostic Intake"
                                : "Start Assessment"}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "history" && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FaHistory className="text-blue-600" />
              <span>Assessment History & Performance Records</span>
            </h3>

            {(!myAttempts || myAttempts.length === 0) ? (
              <div className="text-center py-12 text-slate-400">
                <FaTasks size={32} className="mx-auto mb-2 opacity-50" />
                <p className="text-xs">
                  No completed assessments yet. Start your first quiz!
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 uppercase text-[10px] font-bold">
                    <tr>
                      <th className="p-3.5 rounded-l-xl">Assessment Title</th>
                      <th className="p-3.5">Topic</th>
                      <th className="p-3.5">Grade</th>
                      <th className="p-3.5">Score</th>
                      <th className="p-3.5">Accuracy</th>
                      <th className="p-3.5">Result</th>
                      <th className="p-3.5">Date</th>
                      <th className="p-3.5 rounded-r-xl">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(myAttempts || []).map((att, idx) => {
                      const sc = att.score ?? 0;
                      const attQuizId = String(
                        (att.quizId && typeof att.quizId === "object" ? att.quizId._id : att.quizId) || ""
                      );
                      const masteredThisQuiz = isQuizMastered({ _id: attQuizId, title: att.quizTitle });
                      const canReattemptRow = Boolean(attQuizId && sc < 75 && !masteredThisQuiz);
                      const grade =
                        sc >= 90 ? "A+" : sc >= 80 ? "A" : sc >= 70 ? "B" : sc >= 60 ? "C" : sc >= 50 ? "D" : "F";
                      return (
                        <tr
                          key={idx}
                          className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
                        >
                          <td className="p-3.5 font-bold text-slate-800 dark:text-slate-200">
                            {att.quizTitle || "Official Statistics Test"}
                          </td>
                          <td className="p-3.5 text-slate-500 font-medium">
                            {att.topic}
                          </td>
                          <td className="p-3.5">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${sc >= 75
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/40"
                                  : sc >= 60
                                    ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300/40"
                                    : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/40"
                                  }`}
                              >
                                Grade {grade}
                              </span>
                              {sc >= 75 && (
                                <span className="px-1.5 py-0.5 rounded-md text-[9px] font-black bg-emerald-600 text-white shadow-2xs">
                                  75%+ Mastered
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-3.5">
                            <span className="font-extrabold text-blue-600 dark:text-blue-400">
                              {att.score}%
                            </span>
                          </td>
                          <td className="p-3.5 font-semibold text-slate-600 dark:text-slate-300">
                            {att.correctCount}/{att.totalQuestions} (
                            {att.accuracy}%)
                          </td>
                          <td className="p-3.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${att.passed
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                                }`}
                            >
                              {att.passed ? "Passed" : "Needs Review"}
                            </span>
                          </td>
                          <td className="p-3.5 text-slate-400 text-[11px]">
                            {new Date(att.createdAt).toLocaleDateString()}
                          </td>
                          <td className="p-3.5">
                            {canReattemptRow ? (
                              <button
                                onClick={() => navigate(`/quiz/${attQuizId}`)}
                                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                              >
                                <FaRedo size={10} />
                                <span>Reattempt</span>
                              </button>
                            ) : (
                              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                {masteredThisQuiz ? "Mastered" : "—"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {showGenModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-blue-600 font-bold text-sm">
                <FaHandSparkles className="text-amber-400" />
                <span>NSSTA AI Quiz Generator</span>
              </div>
              <button
                onClick={() => setShowGenModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Generate Custom Statistical Assessment
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                SankhyaIQ™ AI Engine will author 4-option MCQs with detailed explanations
                aligned with MoSPI standards.
              </p>
            </div>

            <form onSubmit={handleGenerateQuiz} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Choose Standard Topic
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:border-blue-500"
                >
                  {SAMPLE_TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Or Custom Official Topic
                </label>
                <input
                  type="text"
                  placeholder="e.g. Small Area Estimation, ASI Schedule Analysis..."
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Difficulty Level
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium focus:border-blue-500"
                  >
                    <option value="Easy">Easy (Foundational)</option>
                    <option value="Medium">Medium (Cadre Standard)</option>
                    <option value="Hard">Hard (Expert Methodologist)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Questions Count
                  </label>
                  <select
                    value={numQuestions}
                    onChange={(e) => setNumQuestions(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium focus:border-blue-500"
                  >
                    <option value={3}>3 Questions (Quick Drill)</option>
                    <option value={5}>5 Questions (Standard)</option>
                    <option value={10}>10 Questions (Comprehensive)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGenModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={genLoading}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {genLoading ? (
                    <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <FaHandSparkles size={12} className="text-amber-300" />
                      <span>Generate & Start</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <Footer />
    </div>
  );
};

export default Quizzes;
