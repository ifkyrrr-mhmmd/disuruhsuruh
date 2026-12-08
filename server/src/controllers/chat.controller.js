import ragChatService from '../services/ragChat.service.js';

export const warmup = (req, res) => {
  ragChatService.warmupRagService();
  return res.status(202).json({ status: 'success', message: 'Warmup asisten dimulai.' });
};

export const sendMessage = async (req, res, next) => {
  try {
    const data = await ragChatService.sendChatMessage({
      sessionToken: req.body.session_token,
      message: req.body.message,
      persistHistory: req.body.persist_history,
      ipAddress: req.ip,
    });
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return next(err);
  }
};

export const getHistory = async (req, res, next) => {
  try {
    const data = await ragChatService.getChatHistory(req.params.sessionToken);
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return next(err);
  }
};

export default { warmup, sendMessage, getHistory };
