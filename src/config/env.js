import dotenv from 'dotenv';

dotenv.config();

/**
 * Variables del chatbot de Instagram (v1.1).
 *
 * Token:
 *  · Inicio de sesión unificado (recomendado): token de usuario del sistema (EAA…, no caduca)
 *    → INSTAGRAM_API_URL=https://graph.facebook.com/v25.0
 *  · Inicio de sesión de Instagram (heredado): token IGAA… (caduca a los 60 días)
 *    → INSTAGRAM_API_URL=https://graph.instagram.com/v25.0
 *  Si INSTAGRAM_API_URL no viene, se elige según el token.
 */
const token = process.env.INSTAGRAM_ACCESS_TOKEN ?? '';
const defaultApi = /^IG/.test(token) ? 'https://graph.instagram.com/v25.0' : 'https://graph.facebook.com/v25.0';

export default {
  // ID de la cuenta profesional de Instagram (17841…). INSTAGRAM_APP_ID se conserva por compatibilidad.
  INSTAGRAM_ACCOUNT_ID: process.env.INSTAGRAM_ACCOUNT_ID || process.env.INSTAGRAM_APP_ID || '',
  INSTAGRAM_APP_ID: process.env.INSTAGRAM_ACCOUNT_ID || process.env.INSTAGRAM_APP_ID || '',
  INSTAGRAM_API_URL: (process.env.INSTAGRAM_API_URL || defaultApi).replace(/\/$/, ''),
  INSTAGRAM_ACCESS_TOKEN: token,
  // Firma de los webhooks (X-Hub-Signature-256):
  //  · inicio de sesión unificado → clave secreta de la app de Meta (Configuración → Básica)
  //  · inicio de sesión de Instagram → "Clave secreta de la app de Instagram"
  // Se prueba con las dos. Si no hay ninguna, no se verifica (solo para pruebas).
  INSTAGRAM_APP_SECRET: process.env.INSTAGRAM_APP_SECRET || '',
  META_APP_SECRET: process.env.META_APP_SECRET || '',
  VERIFY_TOKEN: process.env.VERIFY_TOKEN || process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN || '',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
  PORT: process.env.PORT || 3002,

  // Comentarios: respuesta pública corta + respuesta privada (DM) con la IA.
  // COMMENT_PUBLIC_REPLY vacío = no responder en público. {usuario} se reemplaza.
  COMMENT_PUBLIC_REPLY: process.env.COMMENT_PUBLIC_REPLY ?? '¡Hola @{usuario}! 🙌 Te escribimos por DM.',
  COMMENT_PRIVATE_REPLY: !/^(0|false|no)$/i.test(process.env.COMMENT_PRIVATE_REPLY ?? 'true'),

  // CRM ValleyTech (Bot Gateway). Con CRM_MODE=gateway el webhook de Instagram apunta al CRM,
  // el CRM entrega los eventos en /crm/events y el bot responde por el CRM.
  CRM_MODE: (process.env.CRM_MODE || (process.env.CRM_BASE_URL ? 'gateway' : 'direct')).toLowerCase(),
  CRM_BASE_URL: (process.env.CRM_BASE_URL || '').replace(/\/$/, ''),
  CRM_API_KEY: process.env.CRM_API_KEY || '',
  CRM_SIGNING_SECRET: process.env.CRM_SIGNING_SECRET || '',
};
