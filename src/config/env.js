import dotenv from 'dotenv';

dotenv.config();

export default {
    "INSTAGRAM_APP_ID": process.env.INSTAGRAM_APP_ID,
    "INSTAGRAM_API_URL": process.env.INSTAGRAM_API_URL,
    "INSTAGRAM_APP_SECRET": process.env.INSTAGRAM_APP_SECRET,
    "INSTAGRAM_ACCESS_TOKEN": process.env.INSTAGRAM_ACCESS_TOKEN,
    "INSTAGRAM_WEBHOOK_VERIFY_TOKEN": process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN,
    "GEMINI_API_KEY": process.env.GEMINI_API_KEY,
    "PORT": process.env.PORT || 3002,
    "NODE_TLS_REJECT_UNAUTHORIZED": process.env.NODE_TLS_REJECT_UNAUTHORIZED
};