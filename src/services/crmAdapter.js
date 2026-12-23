import crypto from 'node:crypto';
import axios from 'axios';
import config from '../config/env.js';
import messageHandler from './messageHandler.js';

/**
 * Bot Gateway del CRM ValleyTech (modo gateway).
 *
 * El webhook de Instagram apunta al CRM. El CRM guarda el mensaje en la bandeja y,
 * si el bot no está en pausa (nadie del equipo tomó el chat), lo entrega aquí:
 *   POST /crm/events  (firmado con CRM_SIGNING_SECRET)
 * El bot responde por el CRM (POST /api/v1/bot/messages con CRM_API_KEY). Así el CRM
 * marca "Respondido por la IA", y si un humano tomó el chat rechaza el envío (409).
 */

function crm() {
  return axios.create({ baseURL: config.CRM_BASE_URL, timeout: 20000, headers: { 'X-Bot-Key': config.CRM_API_KEY, 'Content-Type': 'application/json' } });
}

function validCrmSignature(req) {
  if (!config.CRM_SIGNING_SECRET) return false;
  const timestamp = req.get('X-ValleyTech-Timestamp') ?? '';
  const header = req.get('X-ValleyTech-Signature') ?? '';
  if (!timestamp || Math.abs(Date.now() - Number(timestamp)) > 5 * 60 * 1000) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', config.CRM_SIGNING_SECRET).update(`${timestamp}.${req.rawBody?.toString('utf8') ?? ''}`).digest('hex');
  return expected.length === header.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(header));
}

/** Transporte por el CRM: misma interfaz que directTransport. */
export function crmTransport(conversationId) {
  const post = async (body) => {
    try {
      return (await crm().post('/api/v1/bot/messages', { conversationId, ...body })).data;
    } catch (error) {
      if (error?.response?.status === 409) {
        // bot_paused: una persona atiende este chat en el CRM; el bot se calla.
        throw Object.assign(new Error('bot_paused'), { botPaused: true });
      }
      throw error;
    }
  };
  return {
    modo: 'gateway',
    typing: async () => {
      try { await crm().post(`/api/v1/bot/conversations/${conversationId}/typing`); } catch { /* mejor esfuerzo */ }
    },
    send: (text) => post({ type: 'text', text }),
    // Botones, carrusel y respuestas rápidas: el CRM los envía tal cual a Instagram.
    sendRaw: (msg) => (msg.attachment || msg.quick_replies ? post({ type: 'instagram', instagram: msg }) : post({ type: 'text', text: msg.text })),
    replyComment: (commentId, text, isPrivate) => post({ type: 'comment_reply', commentId, text, private: Boolean(isPrivate) }),
    // "Transferido por la IA" en la bandeja: el CRM pausa el bot y avisa al equipo.
    handoff: async (reason) => { await crm().post(`/api/v1/bot/conversations/${conversationId}/handoff`, { reason: String(reason).slice(0, 200) }); },
  };
}

class CrmAdapter {
  async handleCrmEvent(req, res) {
    if (!validCrmSignature(req)) return res.status(401).json({ error: 'firma inválida' });
    res.sendStatus(200); // el CRM espera 200 rápido; la respuesta sale por su API

    const p = req.body ?? {};
    const conversationId = p.conversation?.id;
    const contactId = p.contact?.waId;
    if (!conversationId || !contactId) return;
    const transport = crmTransport(conversationId);
    const message = p.message ?? {};
    const content = message.content ?? {};

    try {
      if (p.event === 'comment.received') {
        const c = content.comment ?? {};
        return await messageHandler.handleComment({ commentId: c.id, userId: contactId, username: c.from?.username ?? p.contact?.username, text: c.text ?? message.text ?? '', transport, conversationId });
      }
      if (p.event === 'message.received') {
        const kind = message.type === 'interactive' ? 'interactive' : message.type;
        const reply = content.interactive?.button_reply;
        const text = message.text ?? content.text?.body ?? reply?.title ?? null;
        // Botón, respuesta rápida o pregunta frecuente: el CRM lo entrega como button_reply con el payload en id.
        const option = reply?.id && reply.id !== reply.title ? reply.id : null;
        return await messageHandler.handleIncomingMessage(contactId, text, { kind, option, transport, conversationId, nombre: p.contact?.name ?? null, inicio: Date.now() });
      }
    } catch (error) {
      if (!error?.botPaused) console.error('[crm] Error atendiendo el evento:', error?.message ?? error);
    }
  }
}

export default new CrmAdapter();
