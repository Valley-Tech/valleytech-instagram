import instagramService, { describeError } from './instagramService.js';
import geminiService from './geminiService.js';
import config from '../config/env.js';
import { esperarEscribiendo } from './escribiendo.js';

/**
 * Lógica del chatbot (v1.1), igual para los dos modos:
 *  · direct  → recibe el webhook de Meta y responde con su token (instagramService).
 *  · gateway → el CRM le entrega los eventos y el bot responde por el CRM (crmAdapter).
 * El "transporte" decide por dónde sale la respuesta; la conversación es la misma.
 */

/** Transporte directo a la API de Instagram. */
export function directTransport(recipientId) {
  return {
    typing: async () => {
      await instagramService.senderAction(recipientId, 'mark_seen');
      await instagramService.senderAction(recipientId, 'typing_on');
    },
    send: (text) => instagramService.sendMessage(recipientId, text),
    replyComment: (commentId, text, isPrivate) => (isPrivate ? instagramService.privateReply(commentId, text) : instagramService.replyToComment(commentId, text)),
  };
}

/** Respuestas fijas para lo que no es texto (la IA solo lee texto). */
const NO_TEXTO = {
  image: '¡Gracias por la foto! 📸 Por ahora leo solo mensajes de texto: cuéntame en un mensaje qué necesitas y te ayudo.',
  video: '¡Gracias por el video! 🎬 Por ahora leo solo texto: escríbeme qué necesitas y te ayudo.',
  audio: '¡Gracias por el audio! 🎤 Por ahora no puedo escuchar notas de voz: ¿me lo escribes, por favor?',
  document: 'Recibí tu archivo 📎. Por ahora leo solo texto: cuéntame en un mensaje qué necesitas.',
  sticker: '😄',
  story_mention: '¡Gracias por mencionarnos en tu historia! 💚 Si quieres un chatbot para tu negocio, escríbeme y te cuento cómo funciona.',
  share: '¡Gracias por compartirlo! 🙌 ¿En qué te puedo ayudar?',
  reel: '¡Gracias por compartir el reel! 🙌 ¿En qué te puedo ayudar?',
};

class MessageHandler {
  /**
   * Mensaje del cliente. `kind` = tipo (text, image, story_mention…).
   * Firma compatible con la v1.0: handleIncomingMessage(senderId, texto).
   */
  async handleIncomingMessage(senderId, text, { transport = directTransport(senderId), kind = 'text', inicio = Date.now() } = {}) {
    try {
      let response;
      const conTexto = ['text', 'interactive', 'story_reply'].includes(kind) && text?.trim();
      if (!conTexto) {
        if (kind === 'text' || kind === 'interactive') return; // sin nada que responder
        response = kind === 'story_reply' ? '¡Gracias por responder nuestra historia! 💚 ¿En qué te ayudo?' : NO_TEXTO[kind] ?? 'Por ahora leo solo mensajes de texto 🙂 ¿En qué te ayudo?';
      } else {
        await transport.typing();
        response = await geminiService(kind === 'story_reply' ? `(Respondió a una historia de ValleyTech) ${text}` : text, senderId);
      }
      await esperarEscribiendo(response, { inicio, mostrar: transport.typing });
      await transport.send(response);
    } catch (error) {
      if (error?.botPaused) return; // un humano tomó el chat en el CRM
      console.error(`[bot] No se pudo responder a ${senderId}: ${describeError(error)}`);
      try { await transport.send('Lo siento, estoy teniendo problemas técnicos. Intenta nuevamente 🔧'); } catch { /* sin más */ }
    }
  }

  /**
   * Comentario en una publicación: respuesta pública corta y respuesta privada (DM)
   * con la IA. Instagram permite una sola respuesta privada por comentario.
   */
  async handleComment({ commentId, userId, username, text, transport }) {
    if (config.COMMENT_PUBLIC_REPLY) {
      try {
        await transport.replyComment(commentId, config.COMMENT_PUBLIC_REPLY.replace('{usuario}', username ?? ''), false);
      } catch (error) {
        console.error(`[bot] Respuesta pública al comentario ${commentId} falló: ${describeError(error)}`);
      }
    }
    if (!config.COMMENT_PRIVATE_REPLY) return;
    try {
      const prompt = `El cliente @${username ?? 'cliente'} comentó en una publicación de ValleyTech: "${text}". Respóndele por mensaje directo, saluda por su usuario y responde su comentario en máximo 3 frases.`;
      const answer = await geminiService(prompt, userId ?? commentId);
      await transport.replyComment(commentId, answer, true);
    } catch (error) {
      console.error(`[bot] Respuesta privada al comentario ${commentId} falló: ${describeError(error)}`);
    }
  }
}

export default new MessageHandler();
