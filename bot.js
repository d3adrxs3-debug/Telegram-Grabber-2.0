const { Telegraf } = require('telegraf');
const express = require('express');

// Получаем настройки из переменных окружения (в Scalingo)
const BOT_TOKEN = process.env.BOT_TOKEN;
const SOURCE_CHANNEL_ID = process.env.SOURCE_CHANNEL_ID;
const DEST_CHANNEL_ID = process.env.DEST_CHANNEL_ID;
const PORT = process.env.PORT || 3000;

// --- ВЕБ-СЕРВЕР ДЛЯ ХОСТИНГА ---
// Scalingo (и аналоги) ожидают, что приложение займет порт ($PORT).
// Без этого хостинг решит, что бот упал, и остановит его.
const app = express();
app.get('/', (req, res) => res.send('Бот-копировальщик активен! 🚀'));
app.listen(PORT, () => {
    console.log(`Веб-сервер запущен на порту ${PORT}`);
});

// --- ЛОГИКА БОТА ---
if (!BOT_TOKEN || !SOURCE_CHANNEL_ID || !DEST_CHANNEL_ID) {
    console.error("ОШИБКА: Отсутствуют обязательные переменные окружения!");
    process.exit(1);
}

const bot = new Telegraf(BOT_TOKEN);

// Слушаем ТОЛЬКО посты в каналах
bot.on('channel_post', async (ctx) => {
    const channelPost = ctx.update.channel_post;
    const chatId = channelPost.chat.id.toString();
    const channelUsername = channelPost.chat.username;

    // --- ФИЛЬТР ПОСТОВ ---
    // Получаем текст сообщения или подпись к медиа
    const text = channelPost.text || channelPost.caption || '';
    
    // Если пост содержит определенное слово или упоминание - пропускаем его
    if (text.includes('@manager_mosflats')) {
        console.log(`[${new Date().toISOString()}] Пост пропущен (содержит @manager_mosflats)`);
        return; // прерываем выполнение
    }

    // Сравниваем ID канала (или @юзернейм, если это публичный канал) с источником
    if (chatId === SOURCE_CHANNEL_ID || `@${channelUsername}` === SOURCE_CHANNEL_ID) {
        try {
            // copyMessage полностью копирует пост без плашки "Переслано от"
            // Включая фото, видео, скрытые элементы и встроенную клавиатуру
            await ctx.telegram.copyMessage(
                DEST_CHANNEL_ID,
                chatId,
                channelPost.message_id
            );
            console.log(`[${new Date().toISOString()}] Пост успешно переслан!`);
        } catch (error) {
            console.error('Ошибка при пересылке поста:', error.message);
        }
    }
});

bot.launch().then(() => {
    console.log('🤖 Telegram-бот успешно подключен и слушает канал!');
});

// Плавная остановка процесса при перезапуске сервера
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
