import { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { setUserData } from "../redux/userSlice";
import { ServerUrl } from "../App";
import axios from "axios";
import toast from "react-hot-toast";
import {
  FaUserGraduate,
  FaShieldAlt,
  FaKey,
  FaEnvelope,
  FaArrowLeft,
  FaUniversity,
  FaCalendarAlt,
  FaBriefcase,
  FaChalkboardTeacher,
  FaUserTie,
  FaPlus,
  FaTrashAlt,
  FaEye,
  FaEyeSlash,
  FaCamera,
  FaUpload,
  FaCheck,
  FaLock,
  FaExclamationCircle,
} from "react-icons/fa";
import { BsCheckCircleFill, BsShieldLockFill, BsArrowRepeat, BsSun, BsMoonStars, BsDisplay } from "react-icons/bs";
import { HiSparkles } from "react-icons/hi";
import { signInWithGooglePopup } from "../utils/googleAuth";
import { useTheme } from "../context/ThemeContext";

export const CADRE_OPTIONS = [
  "Indian Statistical Service (ISS) Officer",
  "Senior Statistical Officer (SSO)",
  "Junior Statistical Officer (JSO)",
  "Field Operations / Investigator (FOD)",
  "Data Scientist / Statistical Analyst",
  "Director / Division Head (CSO / NSSO)",
];

export const EDUCATION_OPTIONS = [
  "M.Sc. in Statistics / Applied Statistics",
  "B.Sc. in Statistics / Mathematics",
  "M.A. / M.Sc. in Applied Economics / Econometrics",
  "B.Tech / B.E. in Data Science / Computer Science",
  "M.Tech / M.S. in Data Science / AI",
  "Ph.D. in Statistics / Operations Research",
  "Other Higher Education Qualification",
];

export const YEAR_RANGE_OPTIONS = [
  "2021 - 2025",
  "2020 - 2024",
  "2019 - 2023",
  "2018 - 2022",
  "2014 - 2018",
  "2010 - 2014",
  "Prior to 2010",
  "Custom Year Range",
];

const Auth = ({ isModel = false, initialIsLogin = true, onClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isSignupRoute =
    !initialIsLogin ||
    (!isModel &&
      (location.pathname === "/signup" ||
        new URLSearchParams(location.search).get("mode") === "signup" ||
        location.state?.mode === "signup"));

  const [isLogin, setIsLogin] = useState(!isSignupRoute);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch();
  const { userData } = useSelector((state) => state.user);
  const { theme, setTheme } = useTheme();

  const [name, setName] = useState(() => location.state?.prefillName || "");
  const [email, setEmail] = useState(() => location.state?.prefillEmail || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authenticatedUser, setAuthenticatedUser] = useState(null);
  const [googleSignupPrompt, setGoogleSignupPrompt] = useState(() =>
    location.state?.fromGoogleLogin
      ? {
        name: location.state?.prefillName || "",
        email: location.state?.prefillEmail || "",
        image: location.state?.prefillImage || "",
        accessToken: location.state?.pendingGoogleAccessToken || "",
      }
      : null
  );

  const [accountRole, setAccountRole] = useState("learner");

  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const inputRefs = useRef([]);

  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotOtpDigits, setForgotOtpDigits] = useState(["", "", "", "", "", ""]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [forgotCountdown, setForgotCountdown] = useState(60);
  const [canResendForgot, setCanResendForgot] = useState(false);
  const forgotInputRefs = useRef([]);

  const [educationList, setEducationList] = useState([
    {
      id: 1,
      degree: EDUCATION_OPTIONS[0],
      customDegree: "",
      collegeName: "",
      passOutYearRange: YEAR_RANGE_OPTIONS[1],
      customYearRange: "",
    },
  ]);
  const [targetCadre, setTargetCadre] = useState(CADRE_OPTIONS[0]);
  const [experienceYears, setExperienceYears] = useState("");
  const [profileImage, setProfileImage] = useState(() => location.state?.prefillImage || "");
  const fileInputRef = useRef(null);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (PNG, JPG, JPEG, WEBP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image file size must be under 5MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX = 360;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX) {
            height = Math.round((height * MAX) / width);
            width = MAX;
          }
        } else {
          if (height > MAX) {
            width = Math.round((width * MAX) / height);
            height = MAX;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        setProfileImage(dataUrl);
        toast.success("Profile photo updated!");
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setProfileImage("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    toast.success("Photo removed. Initial letter avatar will be used.");
  };

  const getUserInitial = () => {
    if (name && name.trim()) return name.trim().charAt(0).toUpperCase();
    if (email && email.trim()) return email.trim().charAt(0).toUpperCase();
    return "O";
  };

  const isFormCompleted = Boolean(
    name && name.trim().length >= 2 &&
    targetCadre && targetCadre.trim().length > 0 &&
    accountRole &&
    (accountRole !== "trainer" || (experienceYears !== "" && Number(experienceYears) >= 0 && !isNaN(Number(experienceYears)))) &&
    educationList && educationList.length > 0 &&
    educationList.every((item) =>
      item.degree && item.degree.trim() &&
      (item.degree !== "Other Higher Education Qualification" || (item.customDegree && item.customDegree.trim().length >= 2)) &&
      item.collegeName && item.collegeName.trim().length >= 2 &&
      item.passOutYearRange && item.passOutYearRange.trim() &&
      (item.passOutYearRange !== "Custom Year Range" || (item.customYearRange && item.customYearRange.trim().length >= 4))
    )
  );

  const getPendingRequirements = () => {
    const list = [];
    if (!name || name.trim().length < 2) list.push("Officer Full Name");
    if (!targetCadre) list.push("Target Cadre");
    if (accountRole === "trainer" && (experienceYears === "" || Number(experienceYears) < 0 || isNaN(Number(experienceYears)))) {
      list.push("Years of Training Experience");
    }
    educationList.forEach((item, idx) => {
      const qNum = idx + 1;
      if (!item.collegeName || item.collegeName.trim().length < 2) {
        list.push(`College / University (Qual #${qNum})`);
      }
      if (item.degree === "Other Higher Education Qualification" && (!item.customDegree || item.customDegree.trim().length < 2)) {
        list.push(`Degree Name (Qual #${qNum})`);
      }
      if (item.passOutYearRange === "Custom Year Range" && (!item.customYearRange || item.customYearRange.trim().length < 4)) {
        list.push(`Pass-out Year (Qual #${qNum})`);
      }
    });
    return list;
  };

  const getCompletionPercentage = () => {
    let score = 0;
    const total = 4;
    if (name && name.trim().length >= 2) score += 1;
    if (targetCadre && targetCadre.trim()) score += 1;
    if (accountRole && (accountRole !== "trainer" || (experienceYears !== "" && Number(experienceYears) >= 0))) score += 1;
    const allEduValid = educationList && educationList.length > 0 && educationList.every((item) =>
      item.collegeName && item.collegeName.trim().length >= 2 &&
      (item.degree !== "Other Higher Education Qualification" || (item.customDegree && item.customDegree.trim().length >= 2)) &&
      (item.passOutYearRange !== "Custom Year Range" || (item.customYearRange && item.customYearRange.trim().length >= 4))
    );
    if (allEduValid) score += 1;
    return Math.round((score / total) * 100);
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (location.state?.fromGoogleLogin) {
      setIsLogin(false);
      setStep(1);
      setIsForgotPassword(false);
      if (location.state.prefillName) setName(location.state.prefillName);
      if (location.state.prefillEmail) setEmail(location.state.prefillEmail);
      if (location.state.prefillImage) setProfileImage(location.state.prefillImage);
      setPassword("");
      setGoogleSignupPrompt({
        name: location.state.prefillName || "",
        email: location.state.prefillEmail || "",
        image: location.state.prefillImage || "",
        accessToken: location.state.pendingGoogleAccessToken || "",
      });
      return;
    }

    if (!isModel) {
      if (
        location.pathname === "/signup" ||
        params.get("mode") === "signup" ||
        location.state?.mode === "signup"
      ) {
        setIsLogin(false);
      } else if (location.pathname === "/auth") {
        setIsLogin(initialIsLogin);
        setGoogleSignupPrompt(null);
      }
    }
  }, [location.pathname, location.search, location.state, initialIsLogin, isModel]);

  useEffect(() => {
    if (userData) {
      if (!userData.isProfileCompleted) {
        setStep(3);
        setAuthenticatedUser(userData);
        if (userData.name) setName(userData.name);
        if (userData.email) setEmail(userData.email);
        if (userData.role) setAccountRole(userData.role);
        if (userData.targetCadre || userData.jobRole) {
          setTargetCadre(userData.targetCadre || userData.jobRole);
        }
        if (userData.image || userData.picture) {
          setProfileImage(userData.image || userData.picture);
        }
      } else if (!isModel) {
        if (userData.role === "trainer" || userData.role === "admin") {
          navigate("/admin", { replace: true });
        } else {
          navigate("/dashboard", { replace: true, state: { fromAuth: true } });
        }
      }
    }
  }, [userData, isModel, navigate]);

  const handleLogout = async () => {
    try {
      await axios.post(`${ServerUrl}/api/auth/logout`, {}, { withCredentials: true });
    } catch (e) {
      console.error("Logout error:", e);
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      sessionStorage.clear();
      dispatch(setUserData(null));
      setAuthenticatedUser(null);
      setProfileImage("");
      setGoogleSignupPrompt(null);
      setStep(1);
      setIsLogin(true);
      if (!isModel && location.pathname === "/signup") {
        navigate("/auth");
      }
      toast.success("Signed out successfully.");
    }
  };

  useEffect(() => {
    let timer;
    if (step === 2 && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    } else if (countdown === 0) {
      setCanResend(true);
    }
    return () => clearInterval(timer);
  }, [step, countdown]);

  useEffect(() => {
    let timer;
    if (isForgotPassword && forgotStep === 2 && forgotCountdown > 0) {
      timer = setInterval(() => {
        setForgotCountdown((prev) => prev - 1);
      }, 1000);
    } else if (forgotCountdown === 0) {
      setCanResendForgot(true);
    }
    return () => clearInterval(timer);
  }, [isForgotPassword, forgotStep, forgotCountdown]);

  const handleOtpChange = (index, value) => {
    if (value.length > 1) {
      const pasted = value.replace(/\D/g, "").slice(0, 6).split("");
      const newDigits = [...otpDigits];
      pasted.forEach((char, i) => {
        if (i < 6) newDigits[i] = char;
      });
      setOtpDigits(newDigits);
      const nextIndex = Math.min(pasted.length, 5);
      inputRefs.current[nextIndex]?.focus();
      return;
    }

    const val = value.replace(/\D/g, "");
    const newDigits = [...otpDigits];
    newDigits[index] = val;
    setOtpDigits(newDigits);

    if (val && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleForgotOtpChange = (index, value) => {
    if (value.length > 1) {
      const pasted = value.replace(/\D/g, "").slice(0, 6).split("");
      const newDigits = [...forgotOtpDigits];
      pasted.forEach((char, i) => {
        if (i < 6) newDigits[i] = char;
      });
      setForgotOtpDigits(newDigits);
      const nextIndex = Math.min(pasted.length, 5);
      forgotInputRefs.current[nextIndex]?.focus();
      return;
    }

    const val = value.replace(/\D/g, "");
    const newDigits = [...forgotOtpDigits];
    newDigits[index] = val;
    setForgotOtpDigits(newDigits);

    if (val && index < 5) {
      forgotInputRefs.current[index + 1]?.focus();
    }
  };

  const handleForgotKeyDown = (index, e) => {
    if (e.key === "Backspace" && !forgotOtpDigits[index] && index > 0) {
      forgotInputRefs.current[index - 1]?.focus();
    }
  };

  const handleAddEducation = () => {
    setEducationList((prev) => [
      ...prev,
      {
        id: Date.now(),
        degree: EDUCATION_OPTIONS[0],
        customDegree: "",
        collegeName: "",
        passOutYearRange: YEAR_RANGE_OPTIONS[1],
        customYearRange: "",
      },
    ]);
  };

  const handleRemoveEducation = (id) => {
    if (educationList.length <= 1) {
      toast.error("At least one educational qualification is required.");
      return;
    }
    setEducationList((prev) => prev.filter((item) => item.id !== id));
  };

  const handleEducationChange = (id, field, value) => {
    setEducationList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleSwitchTab = (loginMode) => {
    setIsLogin(loginMode);
    if (loginMode) {
      setGoogleSignupPrompt(null);
    }
    if (!isModel) {
      if (loginMode && location.pathname !== "/auth") {
        navigate("/auth");
      } else if (!loginMode && location.pathname !== "/signup") {
        navigate("/signup");
      }
    }
  };

  const handleGoogleAuth = async (overrideGoogleUser = null, overrideMode = null) => {
    setLoading(true);
    let googleUser = overrideGoogleUser;
    const authMode = overrideMode || (isLogin ? "login" : "signup");
    try {
      if (!googleUser) {
        googleUser = await signInWithGooglePopup();
      }

      const { data } = await axios.post(
        `${ServerUrl}/api/auth/google`,
        {
          name: googleUser.name,
          email: googleUser.email,
          image: googleUser.image,
          accessToken: googleUser.accessToken,
          mode: authMode,
          role: authMode === "signup" ? accountRole : undefined,
        },
        { withCredentials: true }
      );

      const loggedUser = data.user || data;
      dispatch(setUserData(loggedUser));
      if (data.token) {
        localStorage.setItem("token", data.token);
      }

      setGoogleSignupPrompt(null);
      setAuthenticatedUser(loggedUser);
      if (loggedUser.name) setName(loggedUser.name);
      if (loggedUser.email) setEmail(loggedUser.email);
      if (loggedUser.role) setAccountRole(loggedUser.role);
      if (loggedUser.image || loggedUser.picture || googleUser.image) {
        setProfileImage(loggedUser.image || loggedUser.picture || googleUser.image);
      }

      if (!loggedUser.isProfileCompleted) {
        setStep(3);
        toast.success(
          data.message ||
          `Google authentication verified! Please configure your official profile.`
        );
      } else {
        toast.success(
          data.message ||
          `Welcome back, ${loggedUser.name || "Officer"}! Signed in with Google. 🚀`
        );
        if (!isModel) {
          if (loggedUser.role === "trainer" || loggedUser.role === "admin") {
            navigate("/admin");
          } else {
            navigate("/dashboard", { state: { fromAuth: true } });
          }
        }
      }
    } catch (error) {
      console.error("[GOOGLE SIGN IN ERROR]", error);
      const resData = error.response?.data;

      if (
        overrideGoogleUser &&
        (error.response?.status === 401 || resData?.code === "GOOGLE_TOKEN_EXPIRED")
      ) {
        setGoogleSignupPrompt(null);
        toast.error("Google session expired. Please verify with Google again.");
        return await handleGoogleAuth(null, authMode);
      }

      if (
        authMode === "login" &&
        (resData?.requiresSignup || error.response?.status === 404)
      ) {
        const unregisteredEmail = resData?.email || googleUser?.email || "";
        const unregisteredName = resData?.name || googleUser?.name || "";
        const unregisteredImage = resData?.image || googleUser?.image || "";

        toast.error(
          resData?.message ||
          `No account found for ${unregisteredEmail || "this email"}. Please sign up first.`
        );

        if (isModel && onClose) {
          onClose();
        }

        setStep(1);
        setIsForgotPassword(false);
        setIsLogin(false);
        if (unregisteredName) setName(unregisteredName);
        if (unregisteredEmail) setEmail(unregisteredEmail);
        if (unregisteredImage) setProfileImage(unregisteredImage);
        setPassword("");
        setGoogleSignupPrompt({
          name: unregisteredName,
          email: unregisteredEmail,
          image: unregisteredImage,
          accessToken: googleUser?.accessToken || "",
        });

        navigate("/signup", {
          state: {
            mode: "signup",
            fromGoogleLogin: true,
            prefillName: unregisteredName,
            prefillEmail: unregisteredEmail,
            prefillImage: unregisteredImage,
            pendingGoogleAccessToken: googleUser?.accessToken || "",
          },
        });
        return;
      }

      if (error.message?.includes("closed") || error.message?.includes("popup_closed")) {
        toast.error("Google sign-in popup was closed.");
      } else {
        toast.error(resData?.message || error.message || "Google authentication failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleInitiateAuth = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Please fill in all required credentials.");
      return;
    }
    if (!isLogin && !name) {
      toast.error("Please provide your full name.");
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        const { data } = await axios.post(
          `${ServerUrl}/api/auth/login-initiate`,
          { email, password },
          { withCredentials: true }
        );
        if (data.success) {
          toast.success(data.message || "Security code sent to your email!");
          setStep(2);
          setCountdown(60);
          setCanResend(false);
          setOtpDigits(["", "", "", "", "", ""]);
        }
      } else {
        const { data } = await axios.post(
          `${ServerUrl}/api/auth/signup-initiate`,
          { name, email, password, role: accountRole },
          { withCredentials: true }
        );
        if (data.success) {
          toast.success(data.message || "Verification code sent to your email!");
          setStep(2);
          setCountdown(60);
          setCanResend(false);
          setOtpDigits(["", "", "", "", "", ""]);
        }
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Authentication initiation failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const fullOtp = otpDigits.join("");
    if (fullOtp.length !== 6) {
      toast.error("Please enter the complete 6-digit verification code.");
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        const { data } = await axios.post(
          `${ServerUrl}/api/auth/login-verify`,
          { email, otp: fullOtp },
          { withCredentials: true }
        );
        if (data.success) {
          dispatch(setUserData(data.user));
          if (data.token) localStorage.setItem("token", data.token);
          setAuthenticatedUser(data.user);
          if (data.user?.role) setAccountRole(data.user.role);
          if (data.user?.image || data.user?.picture) {
            setProfileImage(data.user.image || data.user.picture);
          }

          if (!data.user.isProfileCompleted) {
            toast.success("Signed in! Please finish your official profile.");
            setStep(3);
          } else {
            toast.success("Welcome back! Signed in securely. ✨");
            if (data.user?.role === "trainer" || data.user?.role === "admin") {
              navigate("/admin");
            } else {
              navigate("/dashboard", { state: { fromAuth: true } });
            }
          }
        }
      } else {
        const { data } = await axios.post(
          `${ServerUrl}/api/auth/signup-verify`,
          { email, otp: fullOtp },
          { withCredentials: true }
        );
        if (data.success) {
          dispatch(setUserData(data.user));
          if (data.token) localStorage.setItem("token", data.token);
          setAuthenticatedUser(data.user);
          if (data.user?.role) setAccountRole(data.user.role);
          if (data.user?.image || data.user?.picture) {
            setProfileImage(data.user.image || data.user.picture);
          }
          toast.success("Account activated! Now set up your statistical profile. 🎓");
          setStep(3);
        }
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Invalid or expired verification code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!canResend) return;
    setLoading(true);
    try {
      const { data } = await axios.post(
        `${ServerUrl}/api/auth/resend-otp`,
        { email, type: isLogin ? "login" : "signup" },
        { withCredentials: true }
      );
      if (data.success) {
        toast.success("Fresh verification code sent to your email!");
        setCountdown(60);
        setCanResend(false);
        setOtpDigits(["", "", "", "", "", ""]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to resend code.");
    } finally {
      setLoading(false);
    }
  };

  const handleInitiateForgotPassword = async (e) => {
    e.preventDefault();
    if (!forgotEmail) {
      toast.error("Please enter your registered email address.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await axios.post(
        `${ServerUrl}/api/auth/forgot-password-initiate`,
        { email: forgotEmail },
        { withCredentials: true }
      );
      if (data.success) {
        toast.success(data.message || "Reset security code sent to your email!");
        setForgotStep(2);
        setForgotCountdown(60);
        setCanResendForgot(false);
        setForgotOtpDigits(["", "", "", "", "", ""]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to initiate password reset.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendForgotOtp = async () => {
    if (!canResendForgot || loading) return;
    setLoading(true);
    try {
      const { data } = await axios.post(
        `${ServerUrl}/api/auth/forgot-password-initiate`,
        { email: forgotEmail },
        { withCredentials: true }
      );
      if (data.success) {
        toast.success("Fresh reset code sent to your email!");
        setForgotCountdown(60);
        setCanResendForgot(false);
        setForgotOtpDigits(["", "", "", "", "", ""]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to resend reset code.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyForgotPassword = async (e) => {
    e.preventDefault();
    const fullOtp = forgotOtpDigits.join("");
    if (fullOtp.length !== 6) {
      toast.error("Please enter the complete 6-digit verification code.");
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      toast.error("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match. Please verify.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await axios.post(
        `${ServerUrl}/api/auth/forgot-password-verify`,
        {
          email: forgotEmail,
          otp: fullOtp,
          newPassword,
        },
        { withCredentials: true }
      );
      if (data.success) {
        toast.success(data.message || "Password reset successfully!");
        setEmail(forgotEmail);
        setPassword("");
        setIsForgotPassword(false);
        setForgotStep(1);
        setIsLogin(true);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to reset password.");
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteProfile = async (e) => {
    e.preventDefault();

    for (let i = 0; i < educationList.length; i++) {
      const item = educationList[i];
      if (!item.collegeName.trim()) {
        toast.error(`Please enter the College / University name for Qualification #${i + 1}.`);
        return;
      }
      if (item.degree === "Other Higher Education Qualification" && !item.customDegree.trim()) {
        toast.error(`Please specify your degree name for Qualification #${i + 1}.`);
        return;
      }
    }

    if (accountRole === "trainer" && (!experienceYears || Number(experienceYears) < 0)) {
      toast.error("Please specify your years of training / domain experience.");
      return;
    }

    const formattedEducation = educationList.map((item) => {
      const finalDeg =
        item.degree === "Other Higher Education Qualification"
          ? item.customDegree.trim() || "Higher Education Degree"
          : item.degree;
      const finalYr =
        item.passOutYearRange === "Custom Year Range"
          ? item.customYearRange.trim() || "2020 - 2024"
          : item.passOutYearRange;
      return {
        degree: finalDeg,
        institution: item.collegeName.trim(),
        yearRange: finalYr,
      };
    });

    const targetUserId = authenticatedUser?._id || userData?._id;
    if (!targetUserId) {
      toast.error("User session expired or not found. Please sign in again.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        userId: targetUserId,
        name: name.trim(),
        image: profileImage || "",
        education: formattedEducation,
        educationalQualification: formattedEducation.map((e) => e.degree).join(", "),
        collegeName: formattedEducation[0]?.institution || "",
        passOutYearRange: formattedEducation[0]?.yearRange || "",
        targetCadre: targetCadre,
        jobRole: targetCadre,
        role: accountRole,
        experienceYears: accountRole === "trainer" ? Number(experienceYears) || 0 : 0,
      };

      const { data } = await axios.post(
        `${ServerUrl}/api/auth/complete-profile`,
        payload,
        { withCredentials: true }
      );

      if (data.success) {
        dispatch(setUserData(data.user));
        toast.success(
          `Welcome to SankhyaIQ AI, ${data.user.name || "Officer"}! Profile configured successfully. 🚀`
        );
        if (data.user?.role === "trainer" || data.user?.role === "admin") {
          navigate("/admin");
        } else {
          navigate("/dashboard", { state: { fromAuth: true } });
        }
      }
    } catch (error) {
      console.error("[PROFILE COMPLETE ERROR]", error);
      toast.error(error.response?.data?.message || "Failed to save profile details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={
      isModel
        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white flex flex-col justify-between p-5 sm:p-7 relative overflow-y-auto max-h-[88vh] custom-scrollbar transition-colors"
        : "min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/80 to-indigo-50 dark:from-slate-950 dark:via-blue-950 dark:to-slate-900 text-slate-900 dark:text-white flex flex-col justify-between py-6 sm:py-8 px-4 sm:px-6 relative overflow-hidden transition-colors"
    }
    >

      <div className={`relative flex items-center justify-between w-full max-w-5xl mx-auto gap-3 z-10 sm:px-35 ${isModel ? "mb-0" : "mb-4"}`}>
        {!isModel && (
          <>
            <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-400/20 dark:bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-400/20 dark:bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
          </>
        )}

        <div
          onClick={() => {
            if (userData && !userData.isProfileCompleted) {
              toast.error("Please complete your profile setup first to access the academy.");
              return;
            }
            navigate("/");
          }}
          className="relative inline-flex items-center gap-2 sm:gap-3 cursor-pointer group select-none shrink min-w-0"
        >
          <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900 text-white flex flex-col items-center justify-center shadow-lg shadow-blue-900/15 dark:shadow-xl border border-blue-400/30 overflow-hidden shrink-0 group-hover:scale-105 transition-transform">
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" />

            <span className="font-black text-sm tracking-tight text-white">
              S
            </span>

            <span className="text-[7px] font-black tracking-widest text-amber-300 flex items-center gap-0.5">
              <HiSparkles size={6} className="text-amber-400 animate-pulse" />
              AI
            </span>
          </div>

          <div className="text-left min-w-0">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              SankhyaIQ{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 dark:from-blue-400 dark:via-indigo-300 dark:to-violet-400">
                AI
              </span>
            </h1>

            <p className="text-[9px] sm:text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-tight">
              National Statistical Systems Training Academy
            </p>
          </div>
        </div>

        {!isModel && (
          <div
            className="relative inline-flex items-center gap-0.5 sm:gap-1 p-1 rounded-xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/90 dark:border-slate-700/80 shadow-sm backdrop-blur-md shrink-0"
            role="group"
            aria-label="Theme switcher"
          >
            <button
              type="button"
              onClick={() => setTheme("light")}
              title="Light Mode"
              aria-label="Light Mode"
              aria-pressed={theme === "light"}
              className={`inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${theme === "light"
                ? "bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-500/40"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
            >
              <BsSun size={12} />
              <span className="hidden sm:inline">Light</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme("dark")}
              title="Dark Mode"
              aria-label="Dark Mode"
              aria-pressed={theme === "dark"}
              className={`inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${theme === "dark"
                ? "bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 ring-1 ring-indigo-200 dark:ring-indigo-500/40"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
            >
              <BsMoonStars size={11} />
              <span className="hidden sm:inline">Dark</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme("system")}
              title="System Theme"
              aria-label="System Theme"
              aria-pressed={theme === "system"}
              className={`inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${theme === "system"
                ? "bg-blue-50 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300 ring-1 ring-blue-200 dark:ring-blue-500/40"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
            >
              <BsDisplay size={11} />
              <span className="hidden sm:inline">System</span>
            </button>
          </div>
        )}
      </div>


      <div
        className={`w-full mx-auto z-10 my-auto transition-all duration-300 ${step === 3 ? "max-w-3xl" : "max-w-md"
          }`}
      >
        <div
          className={
            isModel
              ? "w-full"
              : "bg-white/95 dark:bg-slate-900/85 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-700/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/70 dark:shadow-2xl dark:shadow-black/40"
          }
        >
          <div className="h-1 w-full bg-gradient-to-r from-[#FF9933] via-slate-200 dark:via-white to-[#138808] rounded-full mb-6" />

          {!isForgotPassword && (
            <div className="flex items-center justify-between mb-6 px-2">
              <div className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${step > 1
                    ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/25"
                    : step === 1
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30 ring-2 ring-blue-500/25 dark:ring-blue-400/40"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                    }`}
                >
                  {step > 1 ? "✓" : "1"}
                </div>
                <span
                  className={`text-[11px] font-semibold ${step === 1
                    ? "text-slate-900 dark:text-white font-bold"
                    : step > 1
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-500 dark:text-slate-400"
                    }`}
                >
                  Account
                </span>
              </div>

              <div
                className={`flex-1 h-0.5 mx-2 transition-colors ${step > 1 ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-700"
                  }`}
              />

              <div className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${step > 2
                    ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/25"
                    : step === 2
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30 ring-2 ring-blue-500/25 dark:ring-blue-400/40"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                    }`}
                >
                  {step > 2 ? "✓" : "2"}
                </div>
                <span
                  className={`text-[11px] font-semibold ${step === 2
                    ? "text-slate-900 dark:text-white font-bold"
                    : step > 2
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-500 dark:text-slate-400"
                    }`}
                >
                  Security OTP
                </span>
              </div>

              <div
                className={`flex-1 h-0.5 mx-2 transition-colors ${step > 2 ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-700"
                  }`}
              />

              <div className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${step === 3
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30 ring-2 ring-blue-500/25 dark:ring-blue-400/40"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                    }`}
                >
                  3
                </div>
                <span
                  className={`text-[11px] font-semibold ${step === 3 ? "text-slate-900 dark:text-white font-bold" : "text-slate-500 dark:text-slate-400"
                    }`}
                >
                  Profile Setup
                </span>
              </div>
            </div>
          )}

          {step === 1 && !isForgotPassword && (
            <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200/90 dark:border-slate-700 mb-6 text-xs font-bold">
              <button
                type="button"
                onClick={() => handleSwitchTab(true)}
                className={`py-2.5 rounded-xl transition-all cursor-pointer ${isLogin
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/20"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
              >
                Officer Sign In
              </button>
              <button
                type="button"
                onClick={() => handleSwitchTab(false)}
                className={`py-2.5 rounded-xl transition-all cursor-pointer ${!isLogin
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/20"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
              >
                New Registration
              </button>
            </div>
          )}

          {isForgotPassword && (
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => {
                  setIsForgotPassword(false);
                  setForgotStep(1);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer mb-2"
              >
                <FaArrowLeft size={10} />
                <span>Back to Sign In</span>
              </button>

              <div className="text-center">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-600/20 border border-indigo-200 dark:border-indigo-500/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-3 shadow-xs">
                  <FaKey size={20} />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {forgotStep === 1 ? "Reset Your Password" : "Set New Password"}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                  {forgotStep === 1
                    ? "Enter your registered email address to receive a secure 6-digit OTP verification code."
                    : `Enter the 6-digit security code sent to ${forgotEmail} and choose a new password.`}
                </p>
              </div>

              {forgotStep === 1 && (
                <form onSubmit={handleInitiateForgotPassword} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Registered Official / Personal Email
                    </label>
                    <div className="relative">
                      <FaEnvelope
                        className="absolute left-3.5 top-3.5 text-slate-400 dark:text-slate-500"
                        size={14}
                      />
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="name@mospi.gov.in / officer@gmail.com"
                        className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3 rounded-xl font-bold text-xs shadow-lg shadow-blue-600/20 hover:shadow-blue-600/30 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <BsShieldLockFill size={14} />
                        <span>Send Password Reset Code</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {forgotStep === 2 && (
                <form onSubmit={handleVerifyForgotPassword} className="space-y-4">
                  <div>
                    <label className="block text-center text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Enter 6-Digit Security Code
                    </label>
                    <div className="flex justify-center gap-2">
                      {forgotOtpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => (forgotInputRefs.current[idx] = el)}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleForgotOtpChange(idx, e.target.value)}
                          onKeyDown={(e) => handleForgotKeyDown(idx, e)}
                          className="w-10 h-12 sm:w-11 sm:h-13 text-center text-lg font-black bg-slate-50 dark:bg-slate-800/90 border-2 border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 transition-all"
                        />
                      ))}
                    </div>

                    <div className="flex items-center justify-between text-xs mt-2 px-1">
                      <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                        {forgotCountdown > 0 ? (
                          <span>
                            Resend in <strong className="text-slate-800 dark:text-slate-200">{forgotCountdown}s</strong>
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-semibold">Code expired?</span>
                        )}
                      </span>

                      <button
                        type="button"
                        disabled={!canResendForgot || loading}
                        onClick={handleResendForgotOtp}
                        className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 disabled:text-slate-400 dark:disabled:text-slate-600 transition-colors cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                      >
                        <BsArrowRepeat size={11} />
                        <span>Resend Code</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      New Password (min. 6 characters)
                    </label>
                    <div className="relative">
                      <FaKey
                        className="absolute left-3.5 top-3.5 text-slate-400 dark:text-slate-500"
                        size={13}
                      />
                      <input
                        type={showNewPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-10 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                      >
                        {showNewPassword ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <FaKey
                        className="absolute left-3.5 top-3.5 text-slate-400 dark:text-slate-500"
                        size={13}
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                      />
                    </div>
                    {confirmPassword && newPassword !== confirmPassword && (
                      <span className="text-[10px] text-rose-600 dark:text-rose-400 font-medium block mt-1">
                        Passwords do not match.
                      </span>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading || forgotOtpDigits.join("").length !== 6 || newPassword.length < 6}
                    className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white py-3 rounded-xl font-bold text-xs shadow-lg shadow-emerald-600/20 hover:shadow-emerald-600/30 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <BsCheckCircleFill size={14} />
                        <span>Update Password & Return to Sign In</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}

          {step === 1 && !isForgotPassword && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {isLogin ? "Welcome Back, Officer" : "Create Official Account"}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {isLogin
                    ? "Sign in with Google or your credentials to access your dashboard."
                    : "Choose your role as a Statistical Learner or Trainer to begin capacity building."}
                </p>
              </div>

              {!isLogin && googleSignupPrompt && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <FaExclamationCircle size={14} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="leading-relaxed">
                      <span className="font-bold block">Email Not Registered Yet</span>
                      <span>
                        No account found for{" "}
                        <strong className="font-bold">{googleSignupPrompt.email}</strong>. Select your role below and sign up with Google or create a password.
                      </span>
                    </div>
                  </div>
                  {googleSignupPrompt.accessToken && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleGoogleAuth(googleSignupPrompt, "signup")}
                      className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] shadow-xs transition-all cursor-pointer disabled:opacity-50"
                    >
                      Continue Sign Up as {googleSignupPrompt.email}
                    </button>
                  )}
                </div>
              )}

              {!isLogin && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Select Your Role <span className="text-rose-500 dark:text-rose-400">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setAccountRole("learner")}
                      className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer relative flex flex-col justify-between ${accountRole === "learner"
                        ? "border-blue-500 bg-blue-50/90 dark:bg-blue-600/20 ring-2 ring-blue-500/20 shadow-sm dark:shadow-md"
                        : "border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-800/80"
                        }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div
                          className={`p-2 rounded-xl ${accountRole === "learner"
                            ? "bg-blue-600 text-white shadow-xs"
                            : "bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                            }`}
                        >
                          <FaUserGraduate size={14} />
                        </div>
                        {accountRole === "learner" && (
                          <BsCheckCircleFill className="text-blue-600 dark:text-blue-400" size={14} />
                        )}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">Statistical Learner</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                          Officer, Trainee & Scholar
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAccountRole("trainer")}
                      className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer relative flex flex-col justify-between ${accountRole === "trainer"
                        ? "border-emerald-500 bg-emerald-50/90 dark:bg-emerald-600/20 ring-2 ring-emerald-500/20 shadow-sm dark:shadow-md"
                        : "border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-800/80"
                        }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div
                          className={`p-2 rounded-xl ${accountRole === "trainer"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                            }`}
                        >
                          <FaChalkboardTeacher size={14} />
                        </div>
                        {accountRole === "trainer" && (
                          <BsCheckCircleFill className="text-emerald-600 dark:text-emerald-400" size={14} />
                        )}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">Statistical Trainer</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                          Faculty & Domain Expert
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={() => handleGoogleAuth()}
                className="w-full bg-white hover:bg-slate-50 dark:hover:bg-slate-100 text-slate-800 py-3 px-4 rounded-xl font-bold text-xs shadow-sm hover:shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50 border border-slate-200 dark:border-slate-300 select-none"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>{isLogin ? "Sign in with Google" : "Sign up with Google"}</span>
              </button>

              <div className="relative my-4 flex items-center gap-3">
                <div className="border-t border-slate-200 dark:border-slate-700/80 flex-1" />
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
                  Or Email 2FA Security
                </span>
                <div className="border-t border-slate-200 dark:border-slate-700/80 flex-1" />
              </div>

              <form onSubmit={handleInitiateAuth} className="space-y-4">

                {!isLogin && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <FaUserGraduate
                        className="absolute left-3.5 top-3.5 text-slate-400 dark:text-slate-500"
                        size={14}
                      />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Ramesh Kumar"
                        className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Official / Gov Email
                  </label>
                  <div className="relative">
                    <FaEnvelope
                      className="absolute left-3.5 top-3.5 text-slate-400 dark:text-slate-500"
                      size={14}
                    />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@mospi.gov.in / name@gmail.com"
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Password
                    </label>
                    {isLogin && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsForgotPassword(true);
                          setForgotEmail(email);
                          setForgotStep(1);
                        }}
                        className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <FaKey
                      className="absolute left-3.5 top-3.5 text-slate-400 dark:text-slate-500"
                      size={14}
                    />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-10 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      {showPassword ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3 rounded-xl font-bold text-xs shadow-lg shadow-blue-600/20 hover:shadow-blue-600/30 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <BsShieldLockFill size={14} />
                      <span>
                        {isLogin
                          ? "Continue & Send Security Code"
                          : `Register as ${accountRole === "trainer" ? "Trainer" : "Learner"} & Verify`}
                      </span>
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {step === 2 && !isForgotPassword && (
            <form onSubmit={handleVerifyOtp} className="space-y-6">
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mb-3 transition-colors cursor-pointer"
                >
                  <FaArrowLeft size={10} />
                  <span>Change Email / Credentials</span>
                </button>

                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-600/20 border border-blue-200 dark:border-blue-500/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-3 shadow-xs">
                  <FaShieldAlt size={22} />
                </div>

                <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  Verify Security Code
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                  We sent a 6-digit verification code to: <br />
                  <span className="font-bold text-blue-600 dark:text-blue-400">{email}</span>
                </p>
              </div>

              <div className="flex justify-center gap-2 sm:gap-3">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => (inputRefs.current[idx] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    className="w-11 h-13 sm:w-12 sm:h-14 text-center text-xl font-extrabold bg-slate-50 dark:bg-slate-800/90 border-2 border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 transition-all"
                  />
                ))}
              </div>

              <div className="flex items-center justify-between text-xs px-1">
                <span className="text-slate-500 dark:text-slate-400">
                  {countdown > 0 ? (
                    <span>
                      Resend in <strong className="text-slate-800 dark:text-slate-200">{countdown}s</strong>
                    </span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">Code expired?</span>
                  )}
                </span>

                <button
                  type="button"
                  disabled={!canResend || loading}
                  onClick={handleResendOtp}
                  className="font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 disabled:text-slate-400 dark:disabled:text-slate-600 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  Resend OTP
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || otpDigits.join("").length !== 6}
                className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white py-3.5 rounded-xl font-bold text-xs shadow-lg shadow-emerald-600/20 hover:shadow-emerald-600/30 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <BsCheckCircleFill size={14} />
                    <span>
                      {isLogin ? "Verify & Sign In" : "Verify & Setup Profile"}
                    </span>
                  </>
                )}
              </button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleCompleteProfile} className="space-y-5">
              {userData && !userData.isProfileCompleted && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-1">
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg shrink-0">⚠️</span>
                    <span className="leading-relaxed">
                      <strong>Mandatory Setup:</strong> Please configure your official cadre profile below to unlock your dashboard and AI training academy.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="self-start sm:self-auto shrink-0 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 border border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 text-xs font-bold transition-all cursor-pointer hover:scale-102"
                  >
                    Sign Out / Switch
                  </button>
                </div>
              )}

              <div>
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-400 text-[10px] font-bold uppercase tracking-wider mb-2">
                  <FaUserGraduate size={11} />
                  <span>Official MoSPI NSSTA Onboarding</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  Statistical Officer Profile Setup
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Configure your verified identity, educational credentials, and cadre specialization to unlock customized competency pathways.
                </p>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 shadow-xs dark:shadow-md">
                <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
                  <div className="relative shrink-0 group">
                    <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-full p-1 bg-gradient-to-tr from-blue-500 via-indigo-500 to-emerald-400 shadow-lg shadow-blue-500/20 flex items-center justify-center">
                      <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-slate-900 flex items-center justify-center relative">
                        {profileImage ? (
                          <img
                            src={profileImage}
                            alt={name || "Officer"}
                            className="w-full h-full object-cover rounded-full group-hover:scale-105 transition-transform duration-200"
                            onError={() => setProfileImage("")}
                          />
                        ) : (
                          <div className="w-full h-full rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 text-white flex items-center justify-center font-black text-3xl shadow-inner select-none uppercase tracking-wider">
                            {getUserInitial()}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center shadow-lg border-2 border-white dark:border-slate-900 cursor-pointer transition-all hover:scale-110"
                      title={profileImage ? "Change Photo" : "Upload Photo"}
                    >
                      <FaCamera size={11} />
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png, image/jpeg, image/jpg, image/webp"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </div>

                  <div className="flex-1 text-center sm:text-left">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1.5">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-center sm:justify-start gap-1.5">
                          <span>Officer Profile Photo</span>
                          {profileImage ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1">
                              <FaCheck size={8} /> Custom Photo
                            </span>
                          ) : (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-bold">
                              Default Initial Avatar
                            </span>
                          )}
                        </h3>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          Shown on your academy certificates, peer cohort forums, and assessment scorecards.
                        </p>
                      </div>

                      <div className="flex items-center justify-center sm:justify-end gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-600/20 dark:hover:bg-blue-600/30 border border-blue-200 dark:border-blue-500/40 text-blue-700 dark:text-blue-300 text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 hover:scale-[1.02] active:scale-[0.98]"
                        >
                          <FaUpload size={10} />
                          <span>{profileImage ? "Change Photo" : "Upload Photo"}</span>
                        </button>
                        {profileImage && (
                          <button
                            type="button"
                            onClick={handleRemoveImage}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 hover:scale-[1.02] active:scale-[0.98]"
                            title="Remove custom photo and use first letter"
                          >
                            <FaTrashAlt size={10} />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-[10px] text-slate-500 mt-1">
                      Supported: JPG, PNG, WEBP (Max 5MB • Automatically scaled & optimized)
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-4 mt-4 border-t border-slate-200 dark:border-slate-700/60">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Officer Full Name <span className="text-rose-500 dark:text-rose-400">*</span>
                      </label>
                      {name && name.trim().length >= 2 ? (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                          <FaCheck size={9} /> Valid
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">Required (min 2 chars)</span>
                      )}
                    </div>
                    <div className="relative">
                      <FaUserTie className="absolute left-3.5 top-3.5 text-slate-400 dark:text-slate-500" size={13} />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Dr. Rajesh Kumar / Ananya Sharma"
                        className="w-full bg-white dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Registered Email
                      </label>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                        <FaCheck size={9} /> Verified Account
                      </span>
                    </div>
                    <div className="relative">
                      <FaEnvelope className="absolute left-3.5 top-3.5 text-slate-400 dark:text-slate-500" size={13} />
                      <input
                        type="email"
                        disabled
                        readOnly
                        value={email || authenticatedUser?.email || userData?.email || ""}
                        className="w-full bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/60 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 cursor-not-allowed select-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 shadow-xs dark:shadow-md space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Target Cadre / Specialization Track <span className="text-rose-500 dark:text-rose-400">*</span>
                    </label>
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">MoSPI Official Cadres</span>
                  </div>
                  <div className="relative">
                    <FaBriefcase className="absolute left-3.5 top-3.5 text-slate-400 dark:text-slate-500" size={13} />
                    <select
                      value={targetCadre}
                      onChange={(e) => setTargetCadre(e.target.value)}
                      className="w-full bg-white dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all cursor-pointer"
                    >
                      {CADRE_OPTIONS.map((cadre) => (
                        <option key={cadre} value={cadre} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                          {cadre}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Academy Operating Role <span className="text-rose-500 dark:text-rose-400">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div
                      onClick={() => setAccountRole("learner")}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 select-none ${accountRole === "learner"
                        ? "bg-blue-50/90 dark:bg-blue-600/15 border-blue-500 shadow-sm dark:shadow-md shadow-blue-500/10 ring-1 ring-blue-500"
                        : "bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600"
                        }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${accountRole === "learner"
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                          }`}
                      >
                        <FaUserTie size={15} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">Statistical Learner</span>
                          {accountRole === "learner" && (
                            <span className="w-2 h-2 rounded-full bg-blue-500 dark:bg-blue-400 animate-pulse" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                          Officer undergoing capacity building, competency assessments, and AI practice.
                        </p>
                      </div>
                    </div>

                    <div
                      onClick={() => setAccountRole("trainer")}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 select-none ${accountRole === "trainer"
                        ? "bg-emerald-50/90 dark:bg-emerald-600/15 border-emerald-500 shadow-sm dark:shadow-md shadow-emerald-500/10 ring-1 ring-emerald-500"
                        : "bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600"
                        }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${accountRole === "trainer"
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                          }`}
                      >
                        <FaChalkboardTeacher size={16} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">Statistical Trainer</span>
                          {accountRole === "trainer" && (
                            <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                          Academy faculty creating modules, rubrics, and supervising trainee cohorts.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {accountRole === "trainer" && (
                  <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-500/40">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                        Years of Training / Domain Experience <span className="text-rose-500 dark:text-rose-400">*</span>
                      </label>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold">
                        Faculty Credential
                      </span>
                    </div>
                    <div className="relative">
                      <FaCalendarAlt className="absolute left-3.5 top-3 text-emerald-600 dark:text-emerald-400" size={13} />
                      <input
                        type="number"
                        min="0"
                        max="50"
                        required
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                        placeholder="e.g. 5"
                        className="w-full bg-white dark:bg-slate-900/90 border border-emerald-300 dark:border-emerald-500/50 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:border-emerald-500 dark:focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 shadow-xs dark:shadow-md space-y-3.5">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700/60 pb-3">
                  <div className="flex items-center gap-2">
                    <FaUniversity className="text-blue-600 dark:text-blue-400" size={14} />
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      Educational Qualifications <span className="text-rose-500 dark:text-rose-400">*</span>
                    </span>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-semibold">
                      {educationList.length} Added
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddEducation}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-600/20 dark:hover:bg-blue-600/30 border border-blue-200 dark:border-blue-500/40 text-blue-700 dark:text-blue-300 text-xs font-bold transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <FaPlus size={10} />
                    <span>Add Qualification</span>
                  </button>
                </div>

                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
                  {educationList.map((item, index) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 space-y-3 relative group shadow-2xs"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                        <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                          <FaUserGraduate size={11} />
                          <span>
                            Qualification #{index + 1}{" "}
                            {index === 0 && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-medium">
                                Primary Degree
                              </span>
                            )}
                          </span>
                        </span>

                        {educationList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveEducation(item.id)}
                            className="text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors p-1 cursor-pointer"
                            title="Remove this qualification"
                          >
                            <FaTrashAlt size={12} />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Degree / Qualification <span className="text-rose-500 dark:text-rose-400">*</span>
                          </label>
                          <div className="relative">
                            <FaUserGraduate
                              className="absolute left-3 top-3 text-slate-400 dark:text-slate-500"
                              size={13}
                            />
                            <select
                              value={item.degree}
                              onChange={(e) =>
                                handleEducationChange(item.id, "degree", e.target.value)
                              }
                              className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all cursor-pointer"
                            >
                              {EDUCATION_OPTIONS.map((opt) => (
                                <option key={opt} value={opt} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>

                          {item.degree === "Other Higher Education Qualification" && (
                            <input
                              type="text"
                              required
                              value={item.customDegree}
                              onChange={(e) =>
                                handleEducationChange(item.id, "customDegree", e.target.value)
                              }
                              placeholder="Specify your degree / qualification name..."
                              className="w-full mt-2 bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                            />
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                              College / University Name <span className="text-rose-500 dark:text-rose-400">*</span>
                            </label>
                            {item.collegeName && item.collegeName.trim().length >= 2 && (
                              <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-0.5">
                                <FaCheck size={7} /> Done
                              </span>
                            )}
                          </div>
                          <div className="relative">
                            <FaUniversity
                              className="absolute left-3 top-3 text-slate-400 dark:text-slate-500"
                              size={13}
                            />
                            <input
                              type="text"
                              required
                              value={item.collegeName}
                              onChange={(e) =>
                                handleEducationChange(item.id, "collegeName", e.target.value)
                              }
                              placeholder="e.g. ISI Kolkata / Delhi University / IIT"
                              className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Pass Out Year Range <span className="text-rose-500 dark:text-rose-400">*</span>
                          </label>
                          <div className="relative">
                            <FaCalendarAlt
                              className="absolute left-3 top-3 text-slate-400 dark:text-slate-500"
                              size={12}
                            />
                            <select
                              value={item.passOutYearRange}
                              onChange={(e) =>
                                handleEducationChange(item.id, "passOutYearRange", e.target.value)
                              }
                              className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all cursor-pointer"
                            >
                              {YEAR_RANGE_OPTIONS.map((yr) => (
                                <option key={yr} value={yr} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                                  {yr}
                                </option>
                              ))}
                            </select>
                          </div>

                          {item.passOutYearRange === "Custom Year Range" && (
                            <input
                              type="text"
                              required
                              value={item.customYearRange}
                              onChange={(e) =>
                                handleEducationChange(item.id, "customYearRange", e.target.value)
                              }
                              placeholder="e.g. 2017 - 2021"
                              className="w-full mt-2 bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/90 shadow-sm dark:shadow-xl space-y-3.5">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <span>Profile Setup Readiness</span>
                    </span>
                    <span
                      className={`text-[11px] font-black px-2 py-0.5 rounded-full ${isFormCompleted
                        ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                        : "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300"
                        }`}
                    >
                      {isFormCompleted ? "100% Ready" : `${getCompletionPercentage()}% Complete`}
                    </span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-950 overflow-hidden border border-slate-300/60 dark:border-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${isFormCompleted
                        ? "bg-gradient-to-r from-blue-500 via-emerald-400 to-teal-400"
                        : "bg-gradient-to-r from-blue-500 to-amber-400"
                        }`}
                      style={{ width: `${getCompletionPercentage()}%` }}
                    />
                  </div>
                </div>

                {!isFormCompleted ? (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                    <div className="font-bold flex items-center gap-1.5 mb-1">
                      <FaExclamationCircle size={12} className="text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>Action Required to Unlock Launch:</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {getPendingRequirements().map((req, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200 text-[10px] font-medium"
                        >
                          • {req}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                    <BsCheckCircleFill size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      All required fields verified! Click below to save your official profile and access the platform.
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!isFormCompleted || loading}
                  className={`w-full py-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2.5 ${isFormCompleted && !loading
                    ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 hover:from-blue-500 hover:via-indigo-500 hover:to-emerald-500 text-white shadow-xl shadow-blue-500/25 cursor-pointer active:scale-[0.99]"
                    : "bg-slate-200 dark:bg-slate-800/80 text-slate-500 border border-slate-300 dark:border-slate-700/80 cursor-not-allowed select-none opacity-75"
                    }`}
                  title={
                    !isFormCompleted
                      ? "Please complete all required fields above to enable this button"
                      : "Click to complete profile setup and launch your dashboard"
                  }
                >
                  {loading ? (
                    <>
                      <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving Profile Configuration...</span>
                    </>
                  ) : !isFormCompleted ? (
                    <>
                      <FaLock size={12} className="text-slate-500" />
                      <span>Complete All Fields Above to Activate Launch</span>
                    </>
                  ) : (
                    <>
                      <BsCheckCircleFill size={15} className="text-emerald-300 animate-pulse" />
                      <span>Complete Profile & Launch Platform 🚀</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {!isModel && (
        <div className="max-w-md w-full mx-auto text-center z-10 mt-6 text-[11px] text-slate-500 dark:text-slate-400">
          © {new Date().getFullYear()} Ministry of Statistics & Programme Implementation (MoSPI).<br />
          Aligned with iGOT Karmayogi & NSSTA TPAC Framework.
        </div>
      )}
    </div>
  );
};

export default Auth;
