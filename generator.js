// [Made By '@zeypheri' on Discord]
const express = require('express');
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const puter = require('@heyputer/puter-js');
const axios = require('axios');

puppeteer.use(StealthPlugin());

// ----- PUTER.JS API KEY -----
puter.defaults.apiKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6InYyIn0.eyJ0IjoidCIsInYiOiIyIiwidG9rZW5fdWlkIjoiY2VkNTg2MjAtM2IwZC00YWJiLThjNWQtMDg2NDRjMjQ3NWYzIiwidXUiOiJucWY5L0NUcFFwT3hOK3ZXcFpYZTdBPT0iLCJzdSI6InBQS1JWd3hyVEx1RVZnS3dOQmRFcEE9PSIsImFpIjoibnFmOS9DVHBRcE94Tit2V3BaWGU3QT09IiwiZnVsbF9hY2Nlc3MiOnRydWUsImlhdCI6MTc4Mjk0NzY1Nn0.7Ak7NcrquKd7muLjbYwSEWT_ZDtorIbBMO6NEjSNAHQ';

// Model you commanded
const CAPTCHA_MODEL = 'claude-opus-4-6';
const WEBHOOK_URL = 'https://discord.com/api/webhooks/1521985983392911441/CJs49MbPJ8NoDSp6jc69XELNSS6r7MNqH_UrUrvbTI-Ya3UEzhADRU6KziujS7jyWTmV';

const APP = express();
const PORT = process.env.PORT || 3000;
APP.get('/', (_, res) => res.send('Puter-powered Roblox account generator is active.'));
APP.listen(PORT, () => console.log(`Emperor's servant listening on port ${PORT}`));

// ----- Credential Generation -----
function randomString(length) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < length; i++) result += chars[Math.floor(Math.random() * chars.length)];
  return result;
}

function generateUsername() {
  let user;
  do {
    user = randomString(Math.floor(Math.random() * 12) + 9); // 9–20 chars
  } while (/^[0-9]/.test(user)); // no leading digit
  return user;
}

function generatePassword() {
  const mustContain = 'lalol';
  const pre = randomString(Math.floor(Math.random() * 3));
  const post = randomString(Math.floor(Math.random() * 3));
  let pw = pre + mustContain + post + randomString(Math.floor(Math.random() * 6) + 4);
  while (pw.length < 10) pw += randomString(1);
  pw = pw.split('').sort(() => Math.random() - 0.5).join('');
  return pw;
}

function generateBirthday() {
  const year = Math.floor(Math.random() * 20) + 1990;
  const month = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
  const day = String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');
  return { year: String(year), month, day };
}

// ----- Username Availability -----
async function isUsernameTaken(username) {
  try {
    const resp = await axios.post('https://auth.roblox.com/v1/usernames/validate', {
      username,
      context: 'Signup',
      birthdate: '2000-01-01'
    });
    return resp.data.code !== 0;
  } catch (e) {
    return true; // assume taken on error
  }
}

// ----- FunCaptcha Solver with claude-opus-4-6 -----
async function solveFunCaptcha(page) {
  try {
    await page.waitForSelector('iframe[src*="funcaptcha"]', { timeout: 8000 });
  } catch { return false; }

  const frameHandle = await page.$('iframe[src*="funcaptcha"]');
  const frame = await frameHandle.contentFrame();
  if (!frame) return false;

  const captchaArea = await frame.$('.fc-challenge-container, .game-container, body');
  if (!captchaArea) return false;

  const screenshotBase64 = await captchaArea.screenshot({ encoding: 'base64' });

  const aiResponse = await puter.ai.chat([
    {
      type: 'text',
      text: 'You are a CAPTCHA solver. Below is a screenshot of a FunCaptcha puzzle. It shows a grid of images with a challenge. Return ONLY a JSON array of image indices (starting 0, left-to-right, top-to-bottom) that must be clicked. Example: [0,2,5]. No extra text.'
    },
    {
      type: 'image',
      image: `data:image/png;base64,${screenshotBase64}`
    }
  ], { model: CAPTCHA_MODEL, temperature: 0.2 });

  console.log('AI CAPTCHA response:', aiResponse);
  const match = aiResponse.match(/\[([^\]]*)\]/);
  if (!match) return false;

  let indices;
  try { indices = JSON.parse(match[0]); } catch { return false; }
  if (!Array.isArray(indices)) return false;

  const imageElements = await frame.$$('.task-image img, .captcha-image, .image');
  for (const idx of indices) {
    if (idx >= 0 && idx < imageElements.length) {
      await imageElements[idx].click();
      await new Promise(r => setTimeout(r, 250 + Math.random() * 400));
    }
  }
  const verifyBtn = await frame.$('.fc-verify-button, button[type="submit"]');
  if (verifyBtn) await verifyBtn.click();
  await page.waitForTimeout(2000);
  return true;
}

// ----- Discord Webhook -----
async function sendToDiscord(username, password) {
  await axios.post(WEBHOOK_URL, {
    content: `🎭 New Roblox account!\n**Username:** \`${username}\`\n**Password:** ||${password}||`
  });
}

// ----- Account Creation -----
async function createAccount(page) {
  let username, password, birthday;
  let attempts = 0;
  while (attempts < 8) {
    username = generateUsername();
    if (!(await isUsernameTaken(username))) break;
    attempts++;
    await new Promise(r => setTimeout(r, 1500 + Math.random() * 1500));
  }
  if (attempts >= 8) throw new Error('No available username found');

  password = generatePassword();
  birthday = generateBirthday();

  await page.goto('https://www.roblox.com/', { waitUntil: 'networkidle2' });
  await page.waitForSelector('#signup-username', { timeout: 15000 });

  await page.type('#signup-username', username, { delay: 40 + Math.random() * 60 });
  await page.type('#signup-password', password, { delay: 40 + Math.random() * 60 });
  await page.select('#MonthDropdown', birthday.month);
  await page.select('#DayDropdown', birthday.day);
  await page.select('#YearDropdown', birthday.year);

  const genderBtn = Math.random() > 0.5 ? '#FemaleButton' : '#MaleButton';
  await page.click(genderBtn);
  await page.click('#signup-button');
  await page.waitForTimeout(4000);

  const captchaFrame = await page.$('iframe[src*="funcaptcha"]');
  if (captchaFrame) {
    const solved = await solveFunCaptcha(page);
    if (!solved) await page.click('#signup-button'); // retry
    await page.waitForTimeout(5000);
  }

  await page.waitForTimeout(4000);
  const url = page.url();
  if (url.includes('/home') || (url.includes('roblox.com') && !url.includes('signup'))) {
    console.log(`✅ Account created: ${username}`);
    await sendToDiscord(username, password);
    return true;
  } else {
    const err = await page.$('.input-validation-error, .form-error');
    if (err) console.log('Error:', await page.evaluate(el => el.textContent, err));
    return false;
  }
}

// ----- Infinite Loop -----
async function generatorLoop() {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (['image', 'stylesheet', 'font'].includes(req.resourceType())) req.abort();
    else req.continue();
  });

  console.log('🔥 Generator running with claude-opus-4-6');
  while (true) {
    try {
      const ok = await createAccount(page);
      const delay = ok ? 22000 + Math.random() * 13000 : 28000 + Math.random() * 10000;
      console.log(`⏳ Next attempt in ${Math.round(delay/1000)}s`);
      await new Promise(r => setTimeout(r, delay));
    } catch (e) {
      console.error('💀 Fatal:', e.message);
      await browser.close();
      await new Promise(r => setTimeout(r, 30000));
      return generatorLoop();
    }
  }
}

setTimeout(() => generatorLoop().catch(console.error), 5000);
