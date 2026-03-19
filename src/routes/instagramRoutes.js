import express from 'express';
import instagramController from '../controllers/instagramController.js';

const router = express.Router();

router.post('/instagram/webhook', instagramController.handleIncoming);
router.get('/instagram/webhook', instagramController.verifyWebhook);

export default router;