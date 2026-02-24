require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const admin = require('firebase-admin');
const https = require('https');
const fs = require('fs');
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use('/videos', express.static(path.join(__dirname, 'videos')));
app.listen(PORT, () => console.log("🌍 Сервер запущен на http://localhost:" + PORT));

if (!fs.existsSync('./videos')) {
  fs.mkdirSync('./videos');
}

const bot = new TelegramBot(process.env.BOT_TOKEN, { polling: true });

admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_KEY))
});

const db = admin.firestore();

bot.on('video', async (msg) => {
  try {
    const fileId = msg.video.file_id;
    const file = await bot.getFile(fileId);

    const fileUrl = `https://api.telegram.org/file/bot${process.env.BOT_TOKEN}/${file.file_path}`;
    const fileName = Date.now() + ".mp4";
    const filePath = path.join(__dirname, 'videos', fileName);

    https.get(fileUrl, (response) => {
      const stream = fs.createWriteStream(filePath);
      response.pipe(stream);

      stream.on('finish', async () => {
        const BASE_URL = process.env.BASE_URL;
        const publicUrl = `${BASE_URL}/videos/${fileName}`;

        await db.collection('videos').add({
          url: publicUrl,
          createdAt: Date.now()
        });

        bot.sendMessage(msg.chat.id, "🎥 Видео добавлено в Pandera Town");
        console.log("Видео сохранено:", publicUrl);
      });
    });

  } catch (err) {
    console.error(err);
    bot.sendMessage(msg.chat.id, "❌ Ошибка загрузки");
  }
});

console.log("🤖 Bot запущен...");