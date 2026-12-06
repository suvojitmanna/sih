import { useEffect } from "react";
import { FaTimes } from "react-icons/fa";
import { useSelector } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import Auth from "../pages/Auth";

const AuthModel = ({ onClose }) => {
  const { userData } = useSelector((state) => state.user);

  useEffect(() => {
    if (userData && userData.isProfileCompleted) {
      onClose();
    }
  }, [userData, onClose]);

  const handleAttemptClose = () => {
    if (userData && !userData.isProfileCompleted) {
      toast.error("Please complete your profile configuration first.");
      return;
    }
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/50 dark:bg-black/65 backdrop-blur-md px-4 py-6 overflow-y-auto"
      >
        <div className="absolute inset-0" onClick={handleAttemptClose} />

        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 40 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{
            type: "spring",
            damping: 20,
            stiffness: 200,
          }}
          className="relative w-full max-w-md z-10 my-auto"
        >
          <div className="absolute -inset-1 rounded-[2.2rem] bg-gradient-to-r from-blue-500/20 via-indigo-500/20 to-violet-500/20 dark:from-indigo-500/30 dark:via-violet-500/30 dark:to-fuchsia-500/30 blur-2xl opacity-70" />

          <button
            onClick={handleAttemptClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 z-50 w-9 h-9 rounded-full bg-slate-100/90 dark:bg-slate-800/90 backdrop-blur-xl border border-slate-200 dark:border-slate-700 shadow-md flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-slate-700 hover:scale-105 transition-all duration-200 cursor-pointer"
          >
            <FaTimes size={14} />
          </button>

          <div className="relative rounded-[2rem] overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-2xl shadow-slate-900/15 dark:shadow-black/50">
            <Auth isModel={true} onClose={onClose} />
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default AuthModel;
