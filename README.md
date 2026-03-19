# ValleyTech Instagram Chatbot

## Overview
The ValleyTech Instagram Chatbot is designed to provide seamless interactions with users on Instagram, leveraging the existing functionalities of the WhatsApp chatbot. This project utilizes the official Meta documentation for the Instagram API to manage user interactions, send messages, and handle webhook events.

## Project Structure
```
valleytech-instagram-chatbot
├── src
│   ├── app.js                  # Entry point of the application
│   ├── config
│   │   └── env.js             # Environment variables and configuration settings
│   ├── controllers
│   │   ├── webhookController.js # Handles incoming webhook events from Instagram
│   │   └── instagramController.js # Manages interactions with the Instagram API
│   ├── routes
│   │   ├── webhookRoutes.js    # Defines routes for webhook endpoints
│   │   └── instagramRoutes.js   # Defines routes for Instagram-specific interactions
│   ├── services
│   │   ├── encryption.js        # Utility functions for encrypting sensitive data
│   │   ├── flowSorteo.js       # Logic for managing promotional flows
│   │   ├── GeminiService.js     # Handles interactions with the Gemini service
│   │   ├── googleSheetsService.js # Functions for interacting with Google Sheets
│   │   ├── messageHandler.js    # Logic for processing messages on Instagram
│   │   ├── whatsappService.js   # Manages interactions with the WhatsApp chatbot
│   │   ├── wompiService.js      # Handles payment processing through Wompi
│   │   ├── instagramService.js   # Functions for interacting with the Instagram API
│   │   └── httpRequest
│   │       └── sendToWhatsApp.js # Functions for sending HTTP requests to WhatsApp API
│   └── types
│       └── index.js            # Exports types and interfaces used throughout the project
├── package.json                 # npm configuration file
├── nodemon.json                 # Configuration for nodemon
└── README.md                    # Documentation for the project
```

## Setup Instructions
1. Clone the repository:
   ```
   git clone <repository-url>
   cd valleytech-instagram-chatbot
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Configure environment variables:
   - Create a `.env` file in the `src/config` directory and add your Instagram API credentials and other necessary configurations.

4. Start the application:
   ```
   npm start
   ```

## Usage Guidelines
- The chatbot will respond to user messages on Instagram and can handle various interactions based on predefined logic.
- Webhook events from Instagram will be processed by the `WebhookController`, ensuring that all incoming messages are handled appropriately.

## Features
- Integration with the Instagram API for sending and receiving messages.
- Webhook handling for real-time interactions.
- Secure communication through encryption.
- Shared functionalities with the existing WhatsApp chatbot.

## Contributing
Contributions are welcome! Please submit a pull request or open an issue for any enhancements or bug fixes.

## License
This project is licensed under the MIT License.