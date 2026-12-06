import Quiz from "../models/quizModel.js";
import QuizAttempt from "../models/quizAttemptModel.js";
import User from "../models/userModel.js";
import {
  generateQuiz,
  evaluateQuizSubmission,
  generateAdaptiveRecommendations,
} from "../services/aiService.js";
import { recalculateUserCompetencyAndGaps } from "../services/competencyCalculationService.js";

export const generateAiQuiz = async (req, res) => {
  try {
    const {
      topic = "Sampling Techniques",
      domain = "Statistical Competencies",
      difficulty = "Medium",
      numQuestions = 5,
    } = req.body;
    const userId = req.userId || req.user?._id || null;

    const validDiff = ["Easy", "Medium", "Hard"].includes(difficulty)
      ? difficulty
      : "Medium";
    const count = Math.max(3, Math.min(20, Number(numQuestions) || 5));

    const generatedData = await generateQuiz({
      topic,
      domain,
      difficulty: validDiff,
      numQuestions: count,
    });

    const safeQuestions = (generatedData.questions || []).map((q, idx) => ({
      question: q.question || `Question ${idx + 1} on ${topic}`,
      options:
        Array.isArray(q.options) && q.options.length >= 4
          ? q.options.slice(0, 4)
          : [
              `A) Standard concept in ${topic}`,
              `B) Alternative methodological convention`,
              `C) Secondary operational parameter`,
              `D) Non-applicable option`,
            ],
      correctAnswer:
        typeof q.correctAnswer === "string" &&
        ["A", "B", "C", "D"].includes(q.correctAnswer.trim().toUpperCase())
          ? q.correctAnswer.trim().toUpperCase()
          : "A",
      explanation:
        q.explanation ||
        `Official guideline concept from NSSTA ${topic} framework.`,
      topic: q.topic || topic,
      difficulty: ["Easy", "Medium", "Hard"].includes(q.difficulty)
        ? q.difficulty
        : validDiff,
      sourceReference: q.sourceReference || `NSSTA ${topic} Guidelines`,
    }));

    const quiz = await Quiz.create({
      title: generatedData.title || `${topic} — Diagnostic Assessment`,
      domain: generatedData.domain || domain,
      topic: generatedData.topic || topic,
      difficulty: validDiff,
      timeLimitMinutes:
        generatedData.timeLimitMinutes || Math.max(5, count * 2),
      questions: safeQuestions,
      createdBy: userId,
      assignedTo: userId,
      isGeneratedByAI: true,
      isPublished: true,
    });

    return res.status(201).json({
      success: true,
      message: `AI Quiz on ${topic} generated successfully! ✨`,
      quiz,
    });
  } catch (error) {
    console.error("[GENERATE QUIZ ERROR]", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getQuizzes = async (req, res) => {
  try {
    const { domain, difficulty, topic, includeMastered } = req.query;
    const userId = req.user?._id || req.userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const userAttempts = await QuizAttempt.find({ userId })
      .sort({ createdAt: -1 })
      .select("quizId score accuracy createdAt");

    const attemptStatsMap = new Map();
    for (const att of userAttempts) {
      const qid = att.quizId ? String(att.quizId) : "";
      if (!qid) continue;
      const sc = Math.max(Number(att.score ?? 0), Number(att.accuracy ?? 0));
      const existing = attemptStatsMap.get(qid);
      if (!existing) {
        attemptStatsMap.set(qid, {
          attemptsCount: 1,
          latestScore: Number(att.score ?? 0),
          bestScore: sc,
        });
      } else {
        existing.attemptsCount += 1;
        existing.bestScore = Math.max(existing.bestScore, sc);
      }
    }

    const masteredIds = [];
    for (const [qid, stats] of attemptStatsMap.entries()) {
      if (stats.bestScore >= 75) {
        masteredIds.push(qid);
      }
    }

    const query = {
      isPublished: true,
      $or: [
        { assignedTo: userId },
        { assignedTo: null, isDiagnostic: { $ne: true } },
        { assignedTo: { $exists: false }, isDiagnostic: { $ne: true } },
      ],
    };

    if (includeMastered !== "true" && masteredIds.length > 0) {
      query._id = { $nin: masteredIds };
    }

    if (domain) query.domain = domain;
    if (difficulty) query.difficulty = difficulty;
    if (topic) query.topic = { $regex: topic, $options: "i" };

    const rawQuizzes = await Quiz.find(query)
      .populate("createdBy", "role")
      .sort({ isDiagnostic: -1, createdAt: -1 });

    const quizzes = rawQuizzes
      .filter((q) => {
        if (q.assignedTo) {
          return String(q.assignedTo) === String(userId);
        }
        if (
          q.createdBy &&
          q.createdBy.role === "learner" &&
          String(q.createdBy._id) !== String(userId)
        ) {
          return false;
        }
        return true;
      })
      .slice(0, 50)
      .map((q) => {
        const stats = attemptStatsMap.get(String(q._id));
        const obj = q.toObject();
        return {
          ...obj,
          myAttemptSummary: stats
            ? {
                attemptsCount: stats.attemptsCount,
                latestScore: stats.latestScore,
                bestScore: stats.bestScore,
                isMastered: stats.bestScore >= 75,
                canReattempt: stats.bestScore < 75,
              }
            : null,
        };
      });

    return res.status(200).json({
      success: true,
      quizzes,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const canUserAccessQuiz = (quiz, req) => {
  const userId = req.user?._id || req.userId;
  const role = req.user?.role;
  if (!userId) return false;
  if (role === "admin" || role === "trainer") return true;
  if (quiz.assignedTo) {
    return String(quiz.assignedTo) === String(userId);
  }
  if (
    quiz.createdBy &&
    quiz.createdBy.role === "learner" &&
    String(quiz.createdBy._id) !== String(userId)
  ) {
    return false;
  }
  return true;
};

export const getQuizById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?._id || req.userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const quiz = await Quiz.findById(id).populate("createdBy", "role");
    if (!quiz) {
      return res
        .status(404)
        .json({ success: false, message: "Quiz not found" });
    }

    if (!canUserAccessQuiz(quiz, req)) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this quiz",
      });
    }

    const userAttempts = await QuizAttempt.find({ userId, quizId: quiz._id })
      .sort({ createdAt: -1 })
      .select("score accuracy createdAt");

    const attemptsCount = userAttempts.length;
    const latestScore = attemptsCount > 0 ? Number(userAttempts[0].score ?? 0) : null;
    const bestScore =
      attemptsCount > 0
        ? Math.max(
            ...userAttempts.map((a) =>
              Math.max(Number(a.score ?? 0), Number(a.accuracy ?? 0)),
            ),
          )
        : 0;

    return res.status(200).json({
      success: true,
      quiz,
      userAttemptStats: {
        attemptsCount,
        latestScore,
        bestScore,
        isMastered: attemptsCount > 0 && bestScore >= 75,
        canReattempt: attemptsCount > 0 && bestScore < 75,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const submitQuizAttempt = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      userAnswers = [],
      timeTakenSeconds = 60,
      tabSwitchCount = 0,
    } = req.body;
    const userId = req.user?._id || req.userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const quiz = await Quiz.findById(id).populate("createdBy", "role");
    if (!quiz) {
      return res
        .status(404)
        .json({ success: false, message: "Quiz not found" });
    }

    if (!canUserAccessQuiz(quiz, req)) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this quiz",
      });
    }

    const alreadyMastered = await QuizAttempt.findOne({
      userId,
      quizId: quiz._id,
      $or: [{ score: { $gte: 75 } }, { accuracy: { $gte: 75 } }],
    });
    if (alreadyMastered) {
      return res.status(400).json({
        success: false,
        message:
          "You have already scored 75% or higher on this quiz. Reattempt is only available when score is below 75%.",
      });
    }

    const evaluation = await evaluateQuizSubmission({
      questions: quiz.questions,
      userAnswers,
    });

    const attempt = await QuizAttempt.create({
      quizId: quiz._id,
      userId,
      quizTitle: quiz.title,
      domain: quiz.domain,
      topic: quiz.topic,
      difficulty: quiz.difficulty,
      score: evaluation.score,
      totalQuestions: evaluation.totalQuestions,
      correctCount: evaluation.correctCount,
      accuracy: evaluation.accuracy,
      timeTakenSeconds,
      tabSwitchCount: Math.max(0, Number(tabSwitchCount) || 0),
      userAnswers: evaluation.evaluatedQuestions,
      topicAnalysis: evaluation.topicAnalysis,
      passed: evaluation.passed,
      aiFeedback: evaluation.passed
        ? `Excellent performance in ${quiz.topic}. Demonstrated solid grasp of core principles.`
        : `Review recommended in ${quiz.topic}. Focus on foundational formulas and NSSTA methodology standards.`,
    });

    let user = await User.findById(userId);
    let adaptiveRecommendations = [];
    if (user) {
      user.quizzesCompleted = (user.quizzesCompleted || 0) + 1;
      user.learningHours =
        (user.learningHours || 0) +
        Math.max(0.25, Math.round((timeTakenSeconds / 3600) * 10) / 10);
      await user.save();

      try {
        const recalcResult = await recalculateUserCompetencyAndGaps(userId);
        if (recalcResult?.user) {
          user = recalcResult.user;
        }
      } catch (recalcErr) {
        console.error("[QUIZ RECALCULATION ERROR]", recalcErr.message);
      }

      const weakTopics =
        evaluation.topicAnalysis
          ?.filter((t) => t.status === "Needs Review")
          .map((t) => t.topic) || [];
      if (weakTopics.length) {
        adaptiveRecommendations = await generateAdaptiveRecommendations({
          weakTopics,
          recentScores: [evaluation.score],
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Quiz submitted and evaluated successfully! 🎉",
      attempt,
      adaptiveRecommendations,
      user: user
        ? {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            isProfileCompleted: Boolean(user.isProfileCompleted),
            profilePhoto: user.profilePhoto,
            designation: user.designation,
            department: user.department,
            jobRole: user.jobRole,
            competencies: user.competencies,
            skillGaps: user.skillGaps,
            learningPath: user.learningPath,
            overallCompetencyScore: user.overallCompetencyScore,
            overallLevel: user.overallLevel,
            learningStreak: user.learningStreak,
            learningHours: user.learningHours,
            quizzesCompleted: user.quizzesCompleted,
          }
        : null,
    });
  } catch (error) {
    console.error("[SUBMIT QUIZ ERROR]", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getMyQuizAttempts = async (req, res) => {
  try {
    const userId = req.user?._id || req.userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const attempts = await QuizAttempt.find({ userId })
      .sort({ createdAt: -1 })
      .limit(100);

    return res.status(200).json({
      success: true,
      attempts,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
