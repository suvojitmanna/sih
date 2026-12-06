import SupportMessage from "../models/supportMessageModel.js";
import User from "../models/userModel.js";

export const getAvailableOfficers = async (req, res) => {
  try {
    const officers = await User.find(
      { role: { $in: ["admin", "trainer"] } },
      "_id name role jobRole designation department",
    ).sort({ name: 1 });

    return res.status(200).json({
      success: true,
      officers,
    });
  } catch (error) {
    console.error("[GET AVAILABLE OFFICERS ERROR]", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const sendOfficerMessage = async (req, res) => {
  try {
    const { message, recipientId, targetRole } = req.body;
    if (!message || !message.trim()) {
      return res
        .status(400)
        .json({ success: false, message: "Message content cannot be empty." });
    }

    const user = req.user;
    let attachmentData = "";
    let attachmentName = "";

    if (req.file) {
      const mimeType = req.file.mimetype || "application/octet-stream";
      attachmentData = `data:${mimeType};base64,${req.file.buffer.toString("base64")}`;
      attachmentName = req.file.originalname;
    }

    let resolvedRecipientId = null;
    let resolvedRecipientName = "NSSTA Secretariat & Faculty";
    let resolvedTargetRole = targetRole || "All";

    if (recipientId) {
      const targetOfficer = await User.findById(recipientId);
      if (!targetOfficer || !["admin", "trainer"].includes(targetOfficer.role)) {
        return res
          .status(404)
          .json({ success: false, message: "Selected officer not found." });
      }
      resolvedRecipientId = targetOfficer._id;
      resolvedRecipientName = targetOfficer.name || targetOfficer.email || "Officer";
      resolvedTargetRole = targetOfficer.jobRole || resolvedTargetRole;
    }

    const newMessage = await SupportMessage.create({
      senderId: user._id,
      senderName: user.name || user.email || "Statistical Officer",
      senderRole: user.role || "learner",
      senderCadre: user.jobRole || user.designation || "Statistical Officer",
      recipientId: resolvedRecipientId,
      recipientName: resolvedRecipientName,
      targetRole: resolvedTargetRole,
      message: message.trim(),
      attachmentData,
      attachmentName,
      isBroadcast: false,
      isRead: false,
    });

    return res.status(201).json({
      success: true,
      message: `Message delivered to ${resolvedRecipientName}.`,
      chatMessage: newMessage,
    });
  } catch (error) {
    console.error("[OFFICER MESSAGE ERROR]", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const sendAdminReply = async (req, res) => {
  try {
    const { officerId, message } = req.body;
    if (!officerId || !message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Recipient and message are required.",
      });
    }

    const targetOfficer = await User.findById(officerId);
    if (!targetOfficer) {
      return res
        .status(404)
        .json({ success: false, message: "Officer not found." });
    }

    let attachmentData = "";
    let attachmentName = "";

    if (req.file) {
      const mimeType = req.file.mimetype || "application/octet-stream";
      attachmentData = `data:${mimeType};base64,${req.file.buffer.toString("base64")}`;
      attachmentName = req.file.originalname;
    }

    const newMessage = await SupportMessage.create({
      senderId: req.user._id,
      senderName: req.user.name || "NSSTA Secretariat & Faculty",
      senderRole: "admin",
      senderCadre: "Academy Faculty",
      recipientId: targetOfficer._id,
      recipientName:
        targetOfficer.name || targetOfficer.email || "Statistical Officer",
      message: message.trim(),
      attachmentData,
      attachmentName,
      isBroadcast: false,
      isRead: false,
    });

    return res.status(201).json({
      success: true,
      message: "Reply delivered to officer in real-time.",
      chatMessage: newMessage,
    });
  } catch (error) {
    console.error("[ADMIN REPLY ERROR]", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getOfficerMessages = async (req, res) => {
  try {
    const userId = req.user._id;
    const userJobRole = req.user.jobRole || "";

    const roleBroadcastMatch = {
      isBroadcast: true,
      $or: [
        { targetRole: "All" },
        { targetRole: { $exists: false } },
        { targetRole: "" },
        ...(userJobRole ? [{ targetRole: userJobRole }] : []),
      ],
    };

    const rawMessages = await SupportMessage.find({
      $or: [
        { senderId: userId },
        { recipientId: userId },
        roleBroadcastMatch,
      ],
    })
      .sort({ createdAt: 1 })
      .lean();

    const userIdStr = userId.toString();
    const messages = rawMessages.map((msg) => {
      const readByUser =
        Array.isArray(msg.readBy) &&
        msg.readBy.some((id) => id.toString() === userIdStr);
      return {
        ...msg,
        isRead: Boolean(msg.isRead || readByUser),
      };
    });

    return res.status(200).json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error("[GET OFFICER MESSAGES ERROR]", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const markOfficerMessagesRead = async (req, res) => {
  try {
    const userId = req.user._id;
    const userJobRole = req.user.jobRole || "";

    await SupportMessage.updateMany(
      { recipientId: userId, isRead: false },
      { $set: { isRead: true }, $addToSet: { readBy: userId } },
    );

    const roleBroadcastMatch = {
      isBroadcast: true,
      $or: [
        { targetRole: "All" },
        { targetRole: { $exists: false } },
        { targetRole: "" },
        ...(userJobRole ? [{ targetRole: userJobRole }] : []),
      ],
    };

    await SupportMessage.updateMany(roleBroadcastMatch, {
      $addToSet: { readBy: userId },
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("[MARK OFFICER MESSAGES READ ERROR]", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getAdminConversationsList = async (req, res) => {
  try {
    const currentAdminId = req.user._id.toString();
    const currentJobRole = req.user.jobRole || "";

    const messages = await SupportMessage.find({ isBroadcast: false })
      .sort({ createdAt: -1 })
      .limit(500);

    const officerMap = {};

    for (const msg of messages) {
      // If a learner targeted a specific officer, only that selected officer can see it
      if (
        msg.senderRole === "learner" &&
        msg.recipientId &&
        msg.recipientId.toString() !== currentAdminId
      ) {
        continue;
      }
      // If unassigned to a specific officer, filter by targetRole when specified
      if (
        msg.senderRole === "learner" &&
        !msg.recipientId &&
        msg.targetRole &&
        msg.targetRole !== "All" &&
        currentJobRole &&
        msg.targetRole !== currentJobRole
      ) {
        continue;
      }

      let officerId = null;
      if (msg.senderRole === "learner") {
        officerId = msg.senderId?.toString();
      } else if (msg.recipientId) {
        officerId = msg.recipientId?.toString();
      } else {
        officerId = msg.senderId?.toString();
      }

      if (!officerId) continue;

      if (!officerMap[officerId]) {
        let officerUser = null;
        try {
          officerUser = await User.findById(
            officerId,
            "name email jobRole department designation",
          );
        } catch (e) {
          console.log("User find error:", e);
        }

        officerMap[officerId] = {
          officerId,
          officerName:
            officerUser?.name || msg.senderName || "Statistical Officer",
          officerEmail: officerUser?.email || "",
          officerCadre:
            officerUser?.jobRole ||
            officerUser?.designation ||
            msg.senderCadre ||
            "Statistical Cadre",
          officerDepartment: officerUser?.department || "MoSPI Headquarters",
          lastMessage: msg.message,
          lastMessageAt: msg.createdAt,
          lastSenderRole: msg.senderRole,
          unreadCount: 0,
        };
      }

      if ((msg.senderRole === "learner" || !msg.recipientId) && !msg.isRead) {
        officerMap[officerId].unreadCount += 1;
      }
    }

    const conversations = Object.values(officerMap).sort(
      (a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt),
    );

    return res.status(200).json({
      success: true,
      conversations,
    });
  } catch (error) {
    console.error("[ADMIN CONVERSATIONS ERROR]", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getConversationForOfficer = async (req, res) => {
  try {
    const { officerId } = req.params;
    if (!officerId) {
      return res
        .status(400)
        .json({ success: false, message: "Officer ID is required." });
    }

    await SupportMessage.updateMany(
      {
        $or: [
          { senderId: officerId, senderRole: "learner" },
          { senderId: officerId, recipientId: null },
        ],
        isRead: false,
      },
      { $set: { isRead: true } },
    );

    const messages = await SupportMessage.find({
      $or: [{ senderId: officerId }, { recipientId: officerId }],
      isBroadcast: false,
    }).sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error("[GET CONVERSATION FOR OFFICER ERROR]", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const broadcastAnnouncement = async (req, res) => {
  try {
    const {
      message,
      title = "Official NSSTA Announcement",
      targetRole = "All",
    } = req.body;
    if (!message || !message.trim()) {
      return res
        .status(400)
        .json({ success: false, message: "Announcement content required." });
    }

    const resolvedTargetRole = targetRole?.trim() || "All";

    const announcement = await SupportMessage.create({
      senderId: req.user._id,
      senderName: `NSSTA Secretariat - ${title}`,
      senderRole: req.user.role || "admin",
      senderCadre: req.user.jobRole || "Official Broadcast",
      recipientId: null,
      recipientName:
        resolvedTargetRole === "All"
          ? "All Cadre Officers & Learners"
          : resolvedTargetRole,
      targetRole: resolvedTargetRole,
      message: message.trim(),
      isBroadcast: true,
      isRead: false,
    });

    return res.status(201).json({
      success: true,
      message:
        resolvedTargetRole === "All"
          ? "Announcement broadcasted to all officers and learners."
          : `Announcement broadcasted to ${resolvedTargetRole} role.`,
      announcement,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getBroadcastAnnouncements = async (req, res) => {
  try {
    const userJobRole = req.user?.jobRole || "";
    const broadcasts = await SupportMessage.find({
      isBroadcast: true,
      $or: [
        { targetRole: "All" },
        { targetRole: { $exists: false } },
        { targetRole: "" },
        { senderId: req.user?._id },
        ...(userJobRole ? [{ targetRole: userJobRole }] : []),
      ],
    })
      .sort({ createdAt: -1 })
      .limit(50);

    return res.status(200).json({
      success: true,
      broadcasts,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteBroadcastAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res
        .status(400)
        .json({ success: false, message: "Announcement ID is required." });
    }

    const broadcast = await SupportMessage.findOneAndDelete({
      _id: id,
      isBroadcast: true,
    });

    if (!broadcast) {
      return res
        .status(404)
        .json({ success: false, message: "Broadcast announcement not found." });
    }

    return res.status(200).json({
      success: true,
      message: "Broadcast announcement deleted successfully.",
    });
  } catch (error) {
    console.error("[DELETE BROADCAST ERROR]", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
