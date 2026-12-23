import dotenv from 'dotenv';

dotenv.config();

/**
 * Variables del chatbot de Instagram (v1.2).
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
const flag = (v, def) => (v == null || v === '' ? def : !/^(0|false|no|off)$/i.test(String(v)));
const num = (v, def) => (Number.isFinite(Number(v)) && String(v).trim() !== '' ? Number(v) : def);
const crmUrl = (process.env.CRM_BASE_URL || '').replace(/\/$/, '');

export default {
  // ID de la cuenta profesional de Instagram (17841…). INSTAGRAM_APP_ID también sirve.
  INSTAGRAM_ACCOUNT_ID: process.env.INSTAGRAM_ACCOUNT_ID || process.env.INSTAGRAM_APP_ID || '',
  INSTAGRAM_APP_ID: process.env.INSTAGRAM_ACCOUNT_ID || process.env.INSTAGRAM_APP_ID || '',
  INSTAGRAM_API_URL: (process.env.INSTAGRAM_API_URL || defaultApi).replace(/\/$/, ''),
  INSTAGRAM_ACCESS_TOKEN: token,
  // Firma de los webhooks (X-Hub-Signature-256): se prueba con las dos claves.
  INSTAGRAM_APP_SECRET: process.env.INSTAGRAM_APP_SECRET || '',
  META_APP_SECRET: process.env.META_APP_SECRET || '',
  VERIFY_TOKEN: process.env.VERIFY_TOKEN || process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN || '',
  PORT: process.env.PORT || 3002,

  // --- IA (v1.2) ----------------------------------------------------------------
  // crm    → la IA y el conocimiento del chatbot en el CRM (POST /api/v1/bot/ai/reply)
  // gemini → la IA local de este bot (GEMINI_API_KEY)
  // off    → sin IA: solo menús y respuestas predefinidas (costo cero)
  // Por defecto: crm si hay CRM_BASE_URL y CRM_API_KEY; si no, gemini si hay clave; si no, off.
  IA: (process.env.IA || (crmUrl && (process.env.CRM_API_KEY || process.env.CRM_AI_API_KEY) ? 'crm' : process.env.GEMINI_API_KEY ? 'gemini' : 'off')).toLowerCase(),
  // Si la IA del CRM no está lista (sin conocimiento o apagada), ¿usar Gemini local de respaldo?
  IA_RESPALDO_LOCAL: flag(process.env.IA_RESPALDO_LOCAL, false),
  // Tope de respuestas de IA por cliente por hora (el resto: menú). Controla el gasto.
  IA_MAX_POR_HORA: num(process.env.IA_MAX_POR_HORA, 12),
  // Mensajes anteriores que se le pasan a la IA (menos = menos tokens).
  IA_HISTORIAL: num(process.env.IA_HISTORIAL, 8),
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
  GEMINI_MAX_TOKENS: num(process.env.GEMINI_MAX_TOKENS, 1000),

  // --- Negocio (textos y enlaces de los menús) ----------------------------------
  NEGOCIO_NOMBRE: process.env.NEGOCIO_NOMBRE || 'ValleyTech',
  SITE_URL: (process.env.SITE_URL || 'https://valley-tech.github.io/').trim(),
  WHATSAPP_ASESOR: (process.env.WHATSAPP_ASESOR || '573225435157').replace(/\D/g, ''),
  ASESOR_NOMBRE: process.env.ASESOR_NOMBRE || 'nuestro asesor',
  // Número de WhatsApp del chatbot demo (abre el chat con "hola").
  WHATSAPP_DEMO: (process.env.WHATSAPP_DEMO || process.env.WHATSAPP_ASESOR || '573225435157').replace(/\D/g, ''),
  // Imagen de las tarjetas de planes (opcional, URL pública https).
  PLANES_IMAGEN_URL: process.env.PLANES_IMAGEN_URL || '',
  // Medios de pago (texto libre; \n para saltos de línea).
  MEDIOS_PAGO: (process.env.MEDIOS_PAGO || '💳 En línea: tarjeta, PSE, Nequi o Bancolombia (Wompi), desde nuestra web.\n🏦 Transferencia: te enviamos las cuentas por WhatsApp.').replace(/\\n/g, '\n'),
  // Minutos que el bot se queda callado con un cliente que pidió asesor (modo direct).
  PAUSA_ASESOR_MIN: num(process.env.PAUSA_ASESOR_MIN, 60),
  // Preguntas frecuentes al abrir el chat y menú fijo de Instagram (se configuran al arrancar).
  ICE_BREAKERS: flag(process.env.ICE_BREAKERS, true),
  MENU_PERSISTENTE: flag(process.env.MENU_PERSISTENTE, true),

  // --- Comentarios --------------------------------------------------------------
  COMMENT_PUBLIC_REPLY: process.env.COMMENT_PUBLIC_REPLY ?? '¡Hola @{usuario}! 🙌 Te escribimos por DM.',
  COMMENT_PRIVATE_REPLY: flag(process.env.COMMENT_PRIVATE_REPLY, true),
  // El DM al comentario: con IA (true) o con el menú de bienvenida (false, sin costo).
  COMMENT_DM_CON_IA: flag(process.env.COMMENT_DM_CON_IA, false),

  // --- CRM ValleyTech (Bot Gateway) ----------------------------------------------
  // gateway: el webhook de Instagram apunta al CRM y el bot responde por el CRM.
  // direct:  el webhook apunta a este bot (puede usar igual la IA del CRM con IA=crm).
  CRM_MODE: (process.env.CRM_MODE || (crmUrl ? 'gateway' : 'direct')).toLowerCase(),
  CRM_BASE_URL: crmUrl,
  CRM_API_KEY: process.env.CRM_API_KEY || '',
  CRM_SIGNING_SECRET: process.env.CRM_SIGNING_SECRET || '',
  // Opcional: API key de OTRO chatbot del CRM cuya IA y conocimiento se quieren usar
  // (p. ej. el ValleyTechBot de WhatsApp, para alimentar una sola base de conocimiento).
  CRM_AI_API_KEY: process.env.CRM_AI_API_KEY || '',
};
