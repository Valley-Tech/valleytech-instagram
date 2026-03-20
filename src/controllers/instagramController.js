import messageHandler from "../services/messageHandler.js";
import instagramService from "../services/instagramService.js";
import config from '../config/env.js';
const respondedComments = new Set();

class InstagramController {
    async handleIncoming(req, res) {
        // 1. Evento de comentario en publicación
        const change = req.body.entry?.[0]?.changes?.[0];
        if (change?.field === "comments" && change?.value?.from?.id !== config.INSTAGRAM_APP_ID) {
            const value = change.value;
            const commentId = value.id;
            const username = value.from?.username;
            
            // Evita responder varias veces al mismo comentario
            if (respondedComments.has(commentId)) return;
            respondedComments.add(commentId);

            const respuesta = `¡Hola @${username}! Gracias por tu comentario. Te escribiré por DM.`;

            try {
                await instagramService.replyToComment(commentId, respuesta);
            } catch (error) {
                console.error("Error respondiendo al comentario:", error.response?.data || error);
            }
            res.sendStatus(200);
        }

        // 2. Evento de mensaje directo (messaging)
        const value = req.body.entry?.[0]?.messaging?.[0];
        const message = value?.message?.text;
        const senderId = value?.sender?.id;

        if (message && senderId !== config.INSTAGRAM_APP_ID) {
            await messageHandler.handleIncomingMessage(senderId, message);
            res.sendStatus(200);
        }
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