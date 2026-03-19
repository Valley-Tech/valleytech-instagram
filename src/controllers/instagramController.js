import messageHandler from "../services/messageHandler.js";
import config from '../config/env.js';

class InstagramController {
    async handleIncoming(req, res) {
        const value = req.body.entry?.[0]?.messaging?.[0];
        
        if (!value) {
            return res.sendStatus(200); // Ignora eventos que no son mensajes
        }
        
        const message = value?.message?.text;
        const senderId = value?.sender?.id;

        if (message && senderId !== config.INSTAGRAM_APP_ID) {
            await messageHandler.handleIncomingMessage(senderId, message);
        }
        res.sendStatus(200);
    }

    verifyWebhook(req, res) {
        const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
        const mode = req.query['hub.mode'];
        const token = req.query['hub.verify_token'];
        const challenge = req.query['hub.challenge'];

        if (mode && token) {
            if (mode === 'subscribe' && token === VERIFY_TOKEN) {
                console.log('Webhook verified successfully!');
                return res.status(200).send(challenge);
            } else {
                return res.status(403).send('Forbidden');
            }
        }
    }
}

export default new InstagramController();