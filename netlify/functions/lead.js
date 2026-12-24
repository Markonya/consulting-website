const SURVEY_ID = '6afe0e089029027820c3f6ec';
const FORM_URL = 'https://forms.yandex.ru/u/' + SURVEY_ID + '/';
const POST_URL = 'https://forms.yandex.ru/u/gateway/root/form/postSurvey';

function json(status, body) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body)
  };
}

function clean(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function cookieHeader(response) {
  const raw = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [];
  return raw.map((item) => item.split(';')[0]).join('; ');
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'method' });

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch (e) {
    return json(400, { ok: false, error: 'bad_json' });
  }

  if (clean(payload.website, 80)) return json(200, { ok: true });

  const name = clean(payload.name, 120);
  const company = clean(payload.company, 160);
  const contact = clean(payload.contact, 160);
  const message = clean(payload.message, 2000);
  const source = clean(payload.source, 180);
  const consent = payload.consent === true;
  const utm = payload.utm && typeof payload.utm === 'object' ? payload.utm : {};

  if (!name || !contact || !consent) return json(400, { ok: false, error: 'required' });

  const project = [message, source].filter(Boolean).join('\n');

  try {
    const page = await fetch(FORM_URL, { headers: { Accept: 'text/html' } });
    const csrf = page.headers.get('x-csrf-token');
    const cookie = cookieHeader(page);
    if (!page.ok || !csrf) return json(502, { ok: false, error: 'form_unavailable' });

    const values = {
      answer_short_text_71478: name,
      answer_non_profile_email_71480: contact,
      answer_long_text_71488: project,
      answer_choices_9008994290552740: ['9008994290552750']
    };
    if (company) values.answer_phone_71479 = company;
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (key) {
      const value = clean(utm[key], 180);
      if (value) values[key] = value;
    });

    const submitted = await fetch(POST_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrf,
        Cookie: cookie,
        Origin: 'https://forms.yandex.ru',
        Referer: FORM_URL
      },
      body: JSON.stringify({
        surveyId: SURVEY_ID,
        values: values,
        parent: 'https://mariankrotov.com/',
        timezone: 'Europe/Moscow'
      })
    });

    const result = await submitted.json().catch(() => ({}));
    if (!submitted.ok) {
      const detail = result && result.details && result.details.submitErrors && result.details.submitErrors[0];
      return json(400, { ok: false, error: 'rejected', message: detail && detail.message ? detail.message : '' });
    }
    return json(200, { ok: true });
  } catch (e) {
    return json(502, { ok: false, error: 'form_unavailable' });
  }
};
