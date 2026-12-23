import config from '../config/env.js';
import instagramService, { describeError, boton } from './instagramService.js';
import { ICE_BREAKERS, MENU_FIJO } from './menus.js';

/**
 * Perfil de mensajería de Instagram (v1.2):
 *  · Preguntas frecuentes (ice breakers): hasta 4 botones que el cliente ve al abrir el chat
 *    por primera vez. Al tocarlas llega un postback → respuesta predefinida, sin IA.
 *  · Menú fijo (persistent menu): siempre disponible en el chat.
 * Se configuran al arrancar (ICE_BREAKERS / MENU_PERSISTENTE = false para no tocarlos).
 * Los chats ya abiertos ven los cambios al actualizar la bandeja de Instagram.
 */
export async function configurarPerfil() {
  if (!config.INSTAGRAM_ACCESS_TOKEN || !config.INSTAGRAM_ACCOUNT_ID) return;
  if (config.ICE_BREAKERS) {
    try {
      await instagramService.setMessengerProfile({ ice_breakers: [{ call_to_actions: ICE_BREAKERS(), locale: 'default' }] });
      console.log('[perfil] Preguntas frecuentes de Instagram configuradas ✓');
    } catch (error) {
      console.warn(`[perfil] No se pudieron configurar las preguntas frecuentes: ${describeError(error)}`);
    }
  }
  if (config.MENU_PERSISTENTE) {
    try {
      await instagramService.setMessengerProfile({ persistent_menu: [{ locale: 'default', call_to_actions: MENU_FIJO().map(boton) }] });
      console.log('[perfil] Menú fijo de Instagram configurado ✓');
    } catch (error) {
      console.warn(`[perfil] No se pudo configurar el menú fijo: ${describeError(error)}`);
    }
  }
}
