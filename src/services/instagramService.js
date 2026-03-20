import axios from 'axios';
import config from '../config/env.js';

class InstagramService {
    async sendMessage(recipientId, message) {
        const url = `${config.INSTAGRAM_API_URL}/${config.INSTAGRAM_APP_ID}/messages?access_token=${config.INSTAGRAM_ACCESS_TOKEN}`;
        const payload = {
            recipient: {
                id: recipientId
            },
            message: {
                text: message
            }
        };

        try {
            const response = await axios.post(url, payload);
            return response.data;
        } catch (error) {
            console.error('Error sending message to Instagram:', error);
            throw error;
        }
    }

    async replyToComment(commentId, message) {
        const url = `${config.INSTAGRAM_API_URL}/${commentId}/replies?access_token=${config.INSTAGRAM_ACCESS_TOKEN}`;
        const payload = { message };
        try {
            const response = await axios.post(url, payload);
            return response.data;
        } catch (error) {
            console.error('Error respondiendo al comentario:', error.response?.data || error);
            throw error;
        }
    }

    async getUserProfile(userId) {
        const url = `${config.INSTAGRAM_API_URL}/${userId}?fields=id,username,name&access_token=${config.INSTAGRAM_ACCESS_TOKEN}`;

        try {
            const response = await axios.get(url);
            return response.data;
        } catch (error) {
            console.error('Error fetching user profile from Instagram:', error);
            throw error;
        }
    }

    // Additional methods for interacting with the Instagram API can be added here
}

export default new InstagramService();