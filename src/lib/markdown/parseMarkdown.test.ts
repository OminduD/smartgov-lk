import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  formatAssistantReplyMarkdown,
  parseMarkdown,
  sanitizeMarkdownUrl,
  stripEmojis,
  stripMarkdown,
  tokenizeStreamingWords,
} from './parseMarkdown';
import { MarkdownPreview } from '../../components/ui/markdown-preview';

test('parseMarkdown parses headings, lists, blockquotes, code blocks, tables, and inline styles', () => {
  const md = [
    '# Passport Requirements',
    '',
    'Bring **Form K35A**, *original* Birth Certificate, and `NIC`.',
    '',
    '- [x] Form K35A',
    '- [ ] Photo receipt',
    '',
    '1. First step',
    '2. Second step',
    '',
    '> Confirm fees on the official site.',
    '',
    '| Document | Status |',
    '| :--- | ---: |',
    '| Birth Certificate | Required |',
    '',
    '```json',
    '{"service": "passport-new"}',
    '```',
  ].join('\n');

  const blocks = parseMarkdown(md);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'list');
  assert.equal(blocks[3].type, 'list');
  assert.equal(blocks[4].type, 'blockquote');
  assert.equal(blocks[5].type, 'table');
  assert.equal(blocks[6].type, 'code');

  const html = renderToStaticMarkup(React.createElement(MarkdownPreview, { content: md }));
  assert.match(html, /<h1[^>]*>Passport Requirements<\/h1>/);
  assert.match(html, /<strong[^>]*>Form K35A<\/strong>/);
  assert.match(html, /<em[^>]*>original<\/em>/);
  assert.match(html, /<code[^>]*>NIC<\/code>/);
  assert.match(html, /Completed:/);
  assert.match(html, /Pending:/);
  assert.match(html, /<ol[^>]*>/);
  assert.match(html, /<blockquote[^>]*>/);
  assert.match(html, /<table[^>]*>/);
  assert.match(html, /<pre[^>]*><code[^>]*>/);
});

test('sanitizeMarkdownUrl blocks unsafe schemes and preserves safe links', () => {
  assert.equal(sanitizeMarkdownUrl('https://www.immigration.gov.lk/'), 'https://www.immigration.gov.lk/');
  assert.equal(sanitizeMarkdownUrl('/services/passport-new'), '/services/passport-new');
  assert.equal(sanitizeMarkdownUrl('mailto:info@example.lk'), 'mailto:info@example.lk');
  assert.equal(sanitizeMarkdownUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeMarkdownUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeMarkdownUrl('//evil.example/phish'), null);

  const html = renderToStaticMarkup(
    React.createElement(MarkdownPreview, {
      content: 'Visit [Official](https://www.immigration.gov.lk) and ignore [bad](javascript:alert(1)) <script>alert(1)</script>',
    })
  );
  assert.match(html, /<a[^>]*href="https:\/\/www\.immigration\.gov\.lk"[^>]*>Official<\/a>/);
  assert.doesNotMatch(html, /href="javascript:/i);
  assert.doesNotMatch(html, />bad<\/a>/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});

test('tokenizeStreamingWords preserves newlines and list structure while streaming', () => {
  const md = '## Steps\n\n- **First** step\n- Second step';
  const tokens = tokenizeStreamingWords(md);
  assert.equal(tokens.join(''), md);
  assert.ok(tokens.length >= 6);

  const partialHtml = renderToStaticMarkup(
    React.createElement(MarkdownPreview, {
      content: tokens.slice(0, 4).join(''),
      showCursor: true,
    })
  );
  assert.match(partialHtml, /<h2[^>]*>Steps<\/h2>/);
  assert.match(partialHtml, /<strong[^>]*>First<\/strong>/);
  assert.match(partialHtml, /animate-pulse/);
});

test('parseMarkdown preserves snake_case identifiers and nested lists across Sinhala/Tamil text', () => {
  const md = [
    'Use `passport_new` and form_k35a_v2.',
    '',
    '- සිංහල පියවර',
    '  - උප්පැන්න සහතිකය',
    '- தமிழ் படி',
  ].join('\n');

  const html = renderToStaticMarkup(React.createElement(MarkdownPreview, { content: md }));
  assert.match(html, /form_k35a_v2/);
  assert.doesNotMatch(html, /<em>k35a<\/em>/);
  assert.match(html, /සිංහල පියවර/);
  assert.match(html, /தமிழ் படி/);
});

test('stripMarkdown produces clean spoken text for TTS', () => {
  const md = '## Steps\n\n- Bring **Form K35A** (`original`) [[1]](https://immigration.gov.lk)\n- Check [official guide](https://immigration.gov.lk)';
  assert.equal(stripMarkdown(md), 'Steps. Bring Form K35A (original) Check official guide');
});

test('stripEmojis removes emojis while preserving Sinhala ZWJ ligatures and Tamil text', () => {
  assert.equal(stripEmojis('Hello 👋 Sri Lanka 🇱🇰!'), 'Hello  Sri Lanka !');
  assert.equal(stripEmojis('ශ්‍රී ලංකා 🛂 විදේශ ගමන් බලපත්‍රය'), 'ශ්‍රී ලංකා  විදේශ ගමන් බලපත්‍රය');
  assert.equal(stripEmojis('இலங்கை கடவுச்சீட்டு ✅'), 'இலங்கை கடவுச்சீட்டு ');

  const html = renderToStaticMarkup(
    React.createElement(MarkdownPreview, { content: '### Topic 📄\n\nBring **Form K35A** ✅' })
  );
  assert.doesNotMatch(html, /📄|✅/);
  assert.match(html, /<h3[^>]*>Topic<\/h3>/);
});

test('formatAssistantReplyMarkdown builds a topic-headed, user-friendly Markdown reply with inline citation pills', () => {
  const md = formatAssistantReplyMarkdown({
    id: 'm1',
    role: 'assistant',
    topic: 'Applying for a First-Time Passport ✨',
    content: 'Here is how to get started with your application:',
    closingNote: 'Check fees on the official portal before visiting. 💡',
    timestamp: '2026-12-08T00:00:00.000Z',
    language: 'en',
    sources: [
      {
        id: 'src-1',
        title: 'Form K35A instructions',
        department: 'Department of Immigration and Emigration',
        url: 'https://www.immigration.gov.lk/k35a',
        retrievedAt: '2026-12-01',
        verificationStatus: 'verified_reference',
        language: 'en',
      },
    ],
    claims: [
      { text: 'Complete **Form K35A** carefully.', sourceIds: ['src-1'] },
      { text: 'Bring your **original Birth Certificate** and **NIC**.', sourceIds: ['src-1'] },
    ],
  });

  assert.match(md, /^### Applying for a First-Time Passport/m);
  assert.match(md, /1\. Complete \*\*Form K35A\*\* carefully\. \[\[1\]\]\(https:\/\/www\.immigration\.gov\.lk\/k35a\)/);
  assert.match(md, /^> Check fees on the official portal before visiting\.$/m);
  assert.doesNotMatch(md, /✨|💡/);

  const html = renderToStaticMarkup(React.createElement(MarkdownPreview, { content: md }));
  assert.match(html, /<h3[^>]*>Applying for a First-Time Passport<\/h3>/);
  assert.match(html, /<ol[^>]*>/);
  assert.match(html, /aria-label="Source 1"/);
  assert.match(html, /<blockquote[^>]*>/);
});
