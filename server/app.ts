import express, { type Request, type RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { findService, supportedServices } from '../src/data/services/registry';
import { filterApplicableRequirements } from '../src/lib/validation/readinessEngine';
import { createGenerator, type Generate } from './ai/gemini';
import {
  createSpeechSynthesizer,
  maxVoiceBytes,
  transcribeAudio,
  type SynthesizeSpeech,
} from './ai/voice';
import { resolveApiKeys, type ServerConfig } from './config';
import { analyzeChatAttachment, analyzeChatImage, answerQuestion } from './controllers/chat';
import { resolveIntent } from './controllers/intent';
import { assistForm } from './controllers/formAssist';
import { guideScreenshot } from './assist/screenshot';
import { assistFormBodyLimit, assistFormPath, assistOnlineForm, isAllowedExtensionOrigin } from './assist/formGuide';
import { assistContentBodyLimit, assistContentPath, assistUniversalContent } from './assist/contentGuide';
import { assistBubbleChat, assistChatBodyLimit, assistChatPath } from './assist/chatGuide';
import { createOfficialForms } from './controllers/officialForms';
import { locateFormPage } from './controllers/formLocate';
import { draftFormPage } from './controllers/formDraft';
import { fetchOfficialForm } from './controllers/formFetch';
import { translateTexts } from './controllers/translate';
import { createDiscovery } from './controllers/discoverService';
import { prepareRequirement } from './controllers/prepareRequirement';
import path from 'node:path';
import { createEvidenceService } from './documents/evidence';
import { maxDocumentBytes, validateChatImageBytes } from './documents/files';
import { ApiError, handleError } from './errors';
import { scenarioAnswers, speakRequest, validateScenario } from './validation';

const asyncRoute = (handler: (req: Request) => Promise<unknown>): RequestHandler =>
  (req, res, next) => { void handler(req).then((data) => res.json({ ok: true, data }), next); };

function rateLimit(max: number): RequestHandler {
  const hits = new Map<string, number>();
  let end = Date.now() + 60_000;
  return (req, _res, next) => {
    if (Date.now() >= end) {
      hits.clear();
      end = Date.now() + 60_000;
    }
    const address = req.ip ?? 'unknown';
    const total = hits.get('total') ?? 0;
    const count = hits.get(address) ?? 0;
    if (total >= max * 3 || count >= max) return next(new ApiError(429, 'RATE_LIMIT', 'Too many requests. Wait a minute and try again.'));
    hits.set('total', total + 1);
    hits.set(address, count + 1);
    next();
  };
}

export function createApp(
  config: ServerConfig,
  generate: Generate = createGenerator(config),
  staticDirectory?: string,
  synthesizeSpeech: SynthesizeSpeech = createSpeechSynthesizer(config)
) {
  const app = express();
  app.disable('x-powered-by');
  const api = express.Router();
  let activeModelRequests = 0;
  const runBounded = async <T>(work: () => Promise<T>): Promise<T> => {
    if (activeModelRequests >= 4) throw new ApiError(503, 'AI_BUSY', 'All analysis slots are busy. Try again shortly.');
    activeModelRequests++;
    try {
      return await work();
    } finally {
      activeModelRequests--;
    }
  };
  const boundedGenerate: Generate = (request) => runBounded(() => generate(request));
  const boundedSynthesize: SynthesizeSpeech = (payload) => runBounded(() => synthesizeSpeech(payload));
  const evidence = createEvidenceService(boundedGenerate);
  const aiRateLimit = rateLimit(15);
  const voiceTranscribeLimit = rateLimit(60);
  api.use((req, res, next) => {
    const requestId = randomUUID();
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Request-ID': requestId });
    if (process.env.NODE_ENV === 'production') {
      const started = Date.now();
      res.once('finish', () => {
        if (res.statusCode >= 400) console.log(JSON.stringify({
          event: 'api_error', requestId, status: res.statusCode, durationMs: Date.now() - started,
        }));
      });
    }
    // Fetch Metadata describes the browser's public URL even when a proxy rewrites Host.
    const origin = req.get('origin');
    const site = req.get('sec-fetch-site');
    // The CivicReady browser extension may call only the extension assist routes.
    if ((req.path === assistFormPath || req.path === assistContentPath || req.path === assistChatPath) && isAllowedExtensionOrigin(origin)) {
      res.set({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'content-type', Vary: 'Origin' });
      return req.method === 'OPTIONS' ? void res.sendStatus(204) : next();
    }
    const matchesHost = ['http://', 'https://'].some((scheme) => origin === scheme + req.get('host'));
    const isCrossSite = site === 'cross-site' || origin === 'null';
    if (isCrossSite || (origin && site !== 'same-origin' && !matchesHost)) {
      return next(new ApiError(403, 'ORIGIN_DENIED', 'Open CivicReady directly in its browser tab to send this request.'));
    }
    next();
  });
  api.use(rateLimit(100));
  // Registered before the 16 kB JSON parser: it may carry a small JPEG crop of the user's own page.
  api.post('/forms/assist', aiRateLimit, express.json({ limit: '600kb' }), asyncRoute((req) => assistForm(req.body, boundedGenerate)));
  api.post(assistFormPath, aiRateLimit, express.json({ limit: assistFormBodyLimit }), asyncRoute((req) => assistOnlineForm(req.body, boundedGenerate)));
  api.post(assistContentPath, aiRateLimit, express.json({ limit: assistContentBodyLimit }), asyncRoute((req) => assistUniversalContent(req.body, boundedGenerate)));
  api.post(assistChatPath, aiRateLimit, express.json({ limit: assistChatBodyLimit }), asyncRoute((req) => assistBubbleChat(req.body, boundedGenerate)));
  // Before the 16 kB parser: a batch of content strings can be larger.
  api.post('/translate', rateLimit(60), express.json({ limit: '64kb' }), asyncRoute((req) => translateTexts(req.body, boundedGenerate)));
  api.use(express.json({ limit: '16kb' }));
  api.get('/health', (_req, res) => {
    const keys = resolveApiKeys(config);
    const aiFeatures = {
      chat: keys.core.length > 0,
      document: keys.document.length > 0,
      voiceInput: keys.voice.length > 0,
      tts: keys.voice.length > 0,
    };
    res.json({
      ok: true,
      data: {
        status: 'ok',
        aiConfigured: aiFeatures.chat || aiFeatures.document || aiFeatures.voiceInput,
        aiFeatures,
        syntheticAnalysisEnabled: config.ENABLE_SYNTHETIC_ANALYSIS === 'true',
      },
    });
  });
  api.get('/services', (_req, res) => res.json({ ok: true, data: supportedServices }));
  const discovery = createDiscovery(boundedGenerate, {
    file: process.env.CIVIC_DISCOVERY_FILE ?? (process.env.NODE_ENV === 'test' ? undefined : path.resolve('server/.data/discovered-services.json')),
  });
  void discovery.load();
  api.post('/services/discover', aiRateLimit, express.json({ limit: '4kb' }), asyncRoute((req) => discovery.discover(req.body)));
  api.get('/services/discovered/:id', asyncRoute((req) => discovery.get(String(req.params.id))));
  api.post('/requirements/prepare', aiRateLimit, express.json({ limit: '4kb' }), asyncRoute((req) => prepareRequirement(req.body, boundedGenerate)));
  const officialForms = createOfficialForms();
  api.get('/forms/:id/status', asyncRoute(async (req) => {
    const form = await officialForms.get(String(req.params.id));
    return { status: form.status, lastModified: form.lastModified, checkedAt: form.checkedAt, sourceUrl: form.sourceUrl };
  }));
  api.post('/forms/:id/locate', aiRateLimit, express.raw({ type: () => true, limit: maxDocumentBytes, inflate: false }), asyncRoute((req) => {
    const { bytes, mime: mimeType } = validateChatImageBytes(req.body, req.get('content-type'));
    const page = Number(req.query.page ?? 0);
    if (!Number.isInteger(page) || page < 0 || page > 20) throw new ApiError(400, 'INVALID_PAGE', 'Choose a page of the form.');
    return locateFormPage(String(req.params.id), page, bytes, mimeType, boundedGenerate);
  }));
  api.post('/assist/screenshot', aiRateLimit, express.raw({ type: () => true, limit: maxDocumentBytes, inflate: false }), asyncRoute((req) => {
    const { bytes, mime } = validateChatImageBytes(req.body, req.get('content-type'));
    return guideScreenshot(req.query, bytes, mime, boundedGenerate);
  }));
  api.post('/forms/draft', aiRateLimit, express.raw({ type: () => true, limit: maxDocumentBytes, inflate: false }), asyncRoute((req) => {
    const { bytes, mime } = validateChatImageBytes(req.body, req.get('content-type'));
    return draftFormPage(req.query, bytes, mime, boundedGenerate);
  }));
  api.get('/forms/fetch', (req, res, next) => {
    fetchOfficialForm(req.query.url).then((bytes) => {
      res.set({ 'Content-Type': 'application/pdf', 'Cache-Control': 'private, max-age=3600' });
      res.send(bytes);
    }, next);
  });
  api.get('/forms/:id/official.pdf', (req, res, next) => {
    officialForms.get(String(req.params.id)).then((form) => {
      res.setHeader('content-type', 'application/pdf');
      res.setHeader('cache-control', 'public, max-age=3600');
      res.setHeader('x-form-status', form.status);
      if (req.query.download) res.setHeader('content-disposition', `attachment; filename="${String(req.params.id).replace(/[^a-z0-9-]/g, '')}.pdf"`);
      res.send(form.bytes);
    }, next);
  });
  api.get('/services/:id', (req, res, next) => {
    const definition = findService(req.params.id);
    if (!definition) return next(new ApiError(404, 'SERVICE_NOT_FOUND', 'CivicReady does not cover this service yet.'));
    res.json({ ok: true, data: definition.service });
  });
  api.get('/services/:id/checklist', (req, res, next) => {
    const service = findService(req.params.id)?.service;
    if (!service) return next(new ApiError(404, 'SERVICE_NOT_FOUND', 'CivicReady does not cover this service yet.'));
    const answers = validateScenario(service, scenarioAnswers.parse(req.query));
    const unresolved = service.eligibilityQuestions.filter((question) => question.required && !Object.hasOwn(answers, question.id)).map((question) => question.id);
    res.json({ ok: true, data: { requirements: answers.scopeConfirmed === 'no' ? [] : filterApplicableRequirements(service.requirements, answers), unresolved } });
  });
  api.post('/intent', aiRateLimit, asyncRoute((req) => resolveIntent(req.body, boundedGenerate)));
  api.post('/chat', aiRateLimit, asyncRoute((req) => answerQuestion(req.body, boundedGenerate, boundedSynthesize)));
  api.post(
    '/chat/attachment',
    aiRateLimit,
    express.raw({ type: () => true, limit: maxDocumentBytes, inflate: false }),
    asyncRoute((req) => analyzeChatAttachment(req.query, req.body, req.get('content-type'), boundedGenerate))
  );
  api.post(
    '/chat/image',
    aiRateLimit,
    express.raw({ type: () => true, limit: maxDocumentBytes, inflate: false }),
    asyncRoute((req) => analyzeChatImage(req.query, req.body, req.get('content-type'), boundedGenerate))
  );
  api.post(
    '/voice/transcribe',
    voiceTranscribeLimit,
    express.raw({ type: () => true, limit: maxVoiceBytes, inflate: false }),
    asyncRoute((req) => transcribeAudio(req.query, req.body, req.get('content-type'), boundedGenerate))
  );
  api.post('/voice/speak', aiRateLimit, (req, res, next) => {
    void (async () => {
      const payload = speakRequest.parse(req.body);
      const { audio, mimeType } = await runBounded(() => synthesizeSpeech(payload));
      res.set('Content-Type', mimeType);
      res.send(audio);
    })().catch(next);
  });
  api.post('/documents/analyze', aiRateLimit, (_req, _res, next) => {
    if (config.ENABLE_SYNTHETIC_ANALYSIS !== 'true') return next(new ApiError(403, 'ANALYSIS_DISABLED', 'The operator has disabled synthetic document analysis.'));
    next();
  }, express.raw({ type: () => true, limit: maxDocumentBytes, inflate: false }),
  asyncRoute((req) => evidence.analyze(req.query, req.body, req.get('content-type'))));
  api.delete('/documents/:id', (req, res) => {
    evidence.remove(z.uuid().parse(req.query.sessionId), z.uuid().parse(req.params.id));
    res.json({ ok: true });
  });
  api.post('/readiness/assess', asyncRoute((req) => evidence.assess(req.body)));
  api.use((_req, _res, next) => next(new ApiError(404, 'API_NOT_FOUND', 'This API route does not exist.')));
  app.use('/api', api);
  if (staticDirectory) {
    app.use(express.static(staticDirectory));
    app.get('*', (_req, res) => res.sendFile(resolve(staticDirectory, 'index.html')));
  }
  app.use(handleError);
  return app;
}
