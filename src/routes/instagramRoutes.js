import express from 'express';
import instagramController from '../controllers/instagramController.js';
import crmAdapter from '../services/crmAdapter.js';

const router = express.Router();

// Webhook de Meta (modo direct): verificación y eventos.
router.get('/instagram/webhook', (req, res) => instagramController.verifyWebhook(req, res));
router.post('/instagram/webhook', (req, res) => instagramController.handleIncoming(req, res));

// Bot Gateway del CRM (modo gateway): el CRM entrega aquí los mensajes y comentarios.
router.post('/crm/events', (req, res) => crmAdapter.handleCrmEvent(req, res));

export default router;
