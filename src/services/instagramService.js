import axios from 'axios';
import config from '../config/env.js';

/**
 * Llamadas a la API de Instagram (v1.1).
 *
 * Cambios frente a la v1.0:
 *  · El token va en la cabecera Authorization, no en la URL: antes, cualquier error
 *    imprimía en los logs de Railway la URL completa con el token.
 *  · Sirve con los dos tipos de token (inicio de sesión unificado → graph.facebook.com,
 *    inicio de sesión de Instagram → graph.instagram.com) según INSTAGRAM_API_URL.
 *  · Textos de más de 1000 caracteres se parten (límite de Instagram).
 *  · "Escribiendo…", visto, respuestas rápidas y respuesta privada a comentarios.
 */
const LIMIT = 1000;

function client() {
  return axios.create({
    baseURL: config.INSTAGRAM_API_URL,
    timeout: 20000,
    headers: { Authorization: `Bearer ${config.INSTAGRAM_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
  });
}

/** Error de Meta legible y sin token. */
export function describeError(error) {
  const e = error?.response?.data?.error;
  if (e) return `${e.message} (código ${e.code}${e.error_subcode ? `/${e.error_subcode}` : ''})`;
  return error?.message ?? String(error);
}

/** Parte un texto largo en trozos ≤1000 caracteres, por párrafo, línea o espacio. */
export function splitText(text, limit = LIMIT) {
  const out = [];
  let rest = String(text ?? '').trim();
  while ([...rest].length > limit) {
    const head = [...rest].slice(0, limit).join('');
    let at = Math.max(head.lastIndexOf('\n\n'), head.lastIndexOf('\n'));
    if (at < limit * 0.4) at = head.lastIndexOf(' ');
    if (at < limit * 0.4) at = head.length;
    out.push(head.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) out.push(rest);
  return out;
}

const cut = (s, n) => { const c = [...String(s ?? '')]; return c.length <= n ? c.join('') : `${c.slice(0, n - 1).join('')}…`; };

/** Botón de Instagram con los límites aplicados (título 20, payload 1000). */
export function boton(b) {
  return b.url
    ? { type: 'web_url', title: cut(b.title, 20), url: b.url }
    : { type: 'postback', title: cut(b.title, 20), payload: String(b.payload ?? b.id ?? b.title).slice(0, 1000) };
}

export function buttonTemplate(text, buttons) {
  return { attachment: { type: 'template', payload: { template_type: 'button', text: cut(text, 640), buttons: buttons.slice(0, 3).map(boton) } } };
}

export function genericTemplate(elements) {
  return {
    attachment: {
      type: 'template',
      payload: {
        template_type: 'generic',
        elements: elements.slice(0, 10).map((e) => ({
          title: cut(e.title, 80),
          ...(e.subtitle ? { subtitle: cut(e.subtitle, 80) } : {}),
          ...(e.image_url ? { image_url: e.image_url } : {}),
          ...(e.buttons?.length ? { buttons: e.buttons.slice(0, 3).map(boton) } : {}),
        })),
      },
    },
  };
}

export function quickReplies(text, options) {
  return { text: cut(text, LIMIT), quick_replies: options.slice(0, 13).map((o) => ({ content_type: 'text', title: cut(o.title, 20), payload: String(o.payload ?? o.id ?? o.title) })) };
}

class InstagramService {
  /** POST /{IG_ID}/messages con un mensaje ya armado. Devuelve el mid. */
  async send(recipient, message) {
    const { data } = await client().post(`/${config.INSTAGRAM_ACCOUNT_ID}/messages`, { recipient, message });
    return data?.message_id ?? null;
  }

  /** Texto (partido si pasa de 1000 caracteres). */
  async sendMessage(recipientId, text) {
    let first = null;
    for (const part of splitText(text)) {
      const mid = await this.send({ id: recipientId }, { text: part });
      first = first ?? mid;
    }
    return first;
  }

  /** Texto con respuestas rápidas (máx. 13, títulos de 20 caracteres). */
  async sendQuickReplies(recipientId, text, options) {
    return this.send({ id: recipientId }, quickReplies(text, options));
  }

  /** "Escribiendo…" (typing_on), visto (mark_seen)… Mejor esfuerzo: nunca rompe la respuesta. */
  async senderAction(recipientId, action) {
    try {
      await client().post(`/${config.INSTAGRAM_ACCOUNT_ID}/messages`, { recipient: { id: recipientId }, sender_action: action });
    } catch (error) {
      console.warn(`[instagram] ${action} falló: ${describeError(error)}`);
    }
  }

  /** Respuesta pública a un comentario. */
  async replyToComment(commentId, message) {
    const { data } = await client().post(`/${commentId}/replies`, { message });
    return data;
  }

  /** Respuesta privada (DM) a un comentario: una vez por comentario y hasta 7 días. */
  async privateReply(commentId, text) {
    return this.send({ comment_id: commentId }, { text: String(text).slice(0, LIMIT) });
  }

  /**
   * Plantilla de botones: texto (≤640) con 1 a 3 botones.
   * Botón { type: 'postback', title, payload } o { type: 'web_url', title, url }.
   */
  async sendButtons(recipientId, text, buttons) {
    return this.send({ id: recipientId }, buttonTemplate(text, buttons));
  }

  /** Carrusel (plantilla genérica): hasta 10 tarjetas con título, subtítulo, imagen y hasta 3 botones. */
  async sendCarousel(recipientId, elements) {
    return this.send({ id: recipientId }, genericTemplate(elements));
  }

  /** Mensaje ya armado en formato de Instagram (lo que construye menus.js). */
  async sendRaw(recipientId, message) {
    return this.send({ id: recipientId }, message);
  }

  /** Preguntas frecuentes (ice breakers) y menú fijo: POST /{IG_ID}/messenger_profile. */
  async setMessengerProfile(body) {
    const { data } = await client().post(`/${config.INSTAGRAM_ACCOUNT_ID}/messenger_profile`, { platform: 'instagram', ...body });
    return data;
  }

  async getUserProfile(userId) {
    const { data } = await client().get(`/${userId}`, { params: { fields: 'name,username' } });
    return data;
  }

  /** @usuario de la propia cuenta (para no responderse a sí misma en los comentarios). */
  async getOwnUsername() {
    try {
      const { data } = await client().get(`/${config.INSTAGRAM_ACCOUNT_ID}`, { params: { fields: 'username' } });
      return data?.username ?? null;
    } catch (error) {
      console.warn(`[instagram] No se pudo leer el @usuario de la cuenta: ${describeError(error)}`);
      return null;
    }
  }
}

export default new InstagramService();
