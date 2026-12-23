import crypto from 'node:crypto';
import messageHandler, { directTransport } from '../services/messageHandler.js';
import { configurarPerfil } from '../services/perfil.js';
import instagramService from '../services/instagramService.js';
import config from '../config/env.js';

/**
 * Webhook de Instagram en modo direct (v1.1).
 *
 * Correcciones frente a la v1.0:
 *  1. Responde 200 de inmediato. Antes esperaba a Gemini y, en eventos sin texto
 *     (vistos, reacciones, ecos) nunca respondía: Meta reintentaba y duplicaba.
 *  2. Recorre todas las entradas y eventos (antes solo entry[0].messaging[0]).
 *  3. Ignora los ecos (mensajes que envía la propia cuenta) por is_echo, no por un ID.
 *  4. Verifica la firma X-Hub-Signature-256 si hay secreto configurado.
 *  5. Descarta mids repetidos (reintentos de Meta).
 *  6. Comentarios: además de la respuesta pública, ahora sí manda el DM (respuesta privada).
 */

const seen = new Map(); // id → timestamp (anti-duplicados, 1 hora)
function firstTime(id) {
  if (!id) return true;
  const now = Date.now();
  if (seen.size > 5000) for (const [k, t] of seen) if (now - t > 3600_000) seen.delete(k);
  if (seen.has(id)) return false;
  seen.set(id, now);
  return true;
}

let ownUsername = null;
if (config.INSTAGRAM_ACCESS_TOKEN) {
  instagramService.getOwnUsername().then((u) => { ownUsername = u; }).catch(() => {});
  // v1.2: preguntas frecuentes al abrir el chat y menú fijo de Instagram.
  configurarPerfil().catch(() => {});
}

function validSignature(req) {
  const secrets = [config.META_APP_SECRET, config.INSTAGRAM_APP_SECRET].filter(Boolean);
  if (!secrets.length) return true; // sin secreto configurado no se puede verificar
  const header = req.get('X-Hub-Signature-256') ?? '';
  if (!req.rawBody || !header.startsWith('sha256=')) return false;
  return secrets.some((secret) => {
    const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
    return expected.length === header.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(header));
  });
}

/** Tipo del mensaje entrante: text, interactive (respuesta rápida), image, story_mention… */
function kindOf(message) {
  if (message.quick_reply) return 'interactive';
  const att = message.attachments?.[0];
  if (att) return { image: 'image', video: 'video', audio: 'audio', file: 'document', sticker: 'sticker', animated_image: 'image', share: 'share', ig_reel: 'reel', reel: 'reel', story_mention: 'story_mention' }[att.type] ?? 'unsupported';
  if (message.reply_to?.story) return 'story_reply';
  return 'text';
}

class InstagramController {
  async handleIncoming(req, res) {
    if (!validSignature(req)) {
      console.warn('[webhook] Firma inválida: revisa META_APP_SECRET / INSTAGRAM_APP_SECRET');
      return res.sendStatus(401);
    }
    // Responder primero: Meta reintenta (y duplica) si tardamos.
    res.sendStatus(200);

    const body = req.body ?? {};
    if (body.object && body.object !== 'instagram') return;
    for (const entry of body.entry ?? []) {
      const accountId = String(entry.id ?? config.INSTAGRAM_ACCOUNT_ID);
      const events = [...(entry.messaging ?? []), ...(entry.changes ?? []).filter((c) => c.value?.sender).map((c) => c.value)];
      for (const event of events) this.handleMessaging(event, accountId).catch((e) => console.error('[webhook] Error procesando mensaje:', e?.message ?? e));
      for (const change of entry.changes ?? []) {
        if (change.field === 'comments' || change.field === 'live_comments') this.handleComment(change.value, accountId).catch((e) => console.error('[webhook] Error procesando comentario:', e?.message ?? e));
      }
    }
  }

  async handleMessaging(event, accountId) {
    const inicio = Date.now();
    const senderId = String(event.sender?.id ?? '');
    // Ecos (lo que envía la cuenta), vistos, reacciones y ediciones: no se responden.
    if (!senderId || senderId === accountId || senderId === String(config.INSTAGRAM_ACCOUNT_ID)) return;
    if (event.message?.is_echo || event.read || event.reaction || event.message_edit || event.message?.is_deleted) return;

    // Botón (plantilla, pregunta frecuente o menú fijo): llega como postback con su payload.
    if (event.postback) {
      if (!firstTime(event.postback.mid ?? `${senderId}:${event.timestamp}`)) return;
      return messageHandler.handleIncomingMessage(senderId, event.postback.title ?? '', { kind: 'interactive', option: event.postback.payload ?? null, inicio, transport: directTransport(senderId) });
    }
    const message = event.message;
    if (!message || !firstTime(message.mid)) return;
    const kind = kindOf(message);
    // Respuesta rápida: el texto es el título y el payload dice qué opción fue.
    return messageHandler.handleIncomingMessage(senderId, message.text ?? null, { kind, option: message.quick_reply?.payload ?? null, inicio, transport: directTransport(senderId) });
  }

  async handleComment(value, accountId) {
    const from = value?.from ?? {};
    if (!value?.id || !from.id) return;
    // Las respuestas de la propia cuenta también llegan como comentarios: no responderse a sí misma.
    if (String(from.id) === accountId || (ownUsername && from.username === ownUsername)) return;
    if (!firstTime(`c:${value.id}`)) return;
    return messageHandler.handleComment({ commentId: value.id, userId: String(from.id), username: from.username, text: value.text ?? '', transport: directTransport(String(from.id)) });
  }

  verifyWebhook(req, res) {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (mode === 'subscribe' && token && token === config.VERIFY_TOKEN) {
      console.log('Webhook verified successfully!');
      return res.status(200).send(challenge);
    }
    return res.sendStatus(403);
  }
}

export default new InstagramController();
