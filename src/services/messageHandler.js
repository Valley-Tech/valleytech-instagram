import instagramService from './instagramService.js';
import geminiService from './geminiService.js';

class MessageHandler {
    constructor() {
    }

    async handleIncomingMessage(senderId, message) {
        if (message) {
            await this.handleAssistant(senderId, message);
        }
    }

    async handleAssistant(userId, message) {
    try {
      // Obtener respuesta de Gemini con memoria de conversación
      const response = await geminiService(message, userId);
      
      // Enviar respuesta al usuario
      await instagramService.sendMessage(userId, response);
    } catch (error) {
      console.error("Error en handleAssistant:", error);
      await instagramService.sendMessage(userId, "Lo siento, estoy teniendo problemas técnicos. Intenta nuevamente 🔧");
    }
  }

}

export default new MessageHandler();