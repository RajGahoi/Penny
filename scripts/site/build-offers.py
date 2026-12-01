"""Builds the offers page and its topic pages, in Hebrew and English, from features.html (head, top bar, footer).
Usage: python scripts/site/build-offers.py website   (run it after scripts/site/build-pages.mjs)
The offers page compares affiliate offers; each topic page answers one search (bank fees, trading accounts,
cash-flow apps, and one page per provider). None of them names the site's own product in its content."""
import re, sys, os, html, json
site = sys.argv[1]
os.chdir(site)
ORIGIN = 'https://sergey-bar.github.io/Penny/'
L = {'bank': 'https://onezero.onelink.me/kAPm/nsavhvci', 'riseup': 'https://riseup-friends.link/cmr?icrc=i0Cefk-9g',
     'psagot': 'https://www.psagotrade.com/friendaffiliate/?account=150211915', 'ibi': 'https://cloud.mc.ibi.co.il/rc?c=C00015233'}

def svg(d, fill=False):
    return ('<svg viewBox="0 0 24 24" fill="%s" stroke="%s" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">%s</svg>'
            % ('currentColor' if fill else 'none', 'none' if fill else 'currentColor', d))
I = {
 'bank': svg('<path d="M3 10l9-6 9 6M5 10v8M9.500 10v8M14.500 10v8M19 10v8M3 21h18"/>'),
 'chart': svg('<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>'),
 'flow': svg('<path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v10a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14h.010"/>'),
 'fee': svg('<circle cx="12" cy="12" r="9"/><path d="M9 15l6-6M9.500 9.500h.010M14.500 14.500h.010"/>'),
 'il': svg('<path d="M5 20V11M11 20V4M17 20v-7M2 20h20"/>'),
 'globe': svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
 'deposit': svg('<path d="M12 4v11m-4.500-4.500L12 15l4.500-4.500M5 19.500h14"/>'),
 'gift': svg('<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1.500-3-5-3-5-.500S10 7 12 7zm0 0c1.500-3 5-3 5-.500S14 7 12 7z"/>'),
 'plus': svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
 'card': svg('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10.500h18M7 15h4"/>'),
 'shield': svg('<path d="M12 3l8 3v6c0 4.500-3.200 8-8 9-4.800-1-8-4.500-8-9V6z"/>'),
 'link': svg('<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700L12 6.300M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>'),
 'family': svg('<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0M16 4.600a3.500 3.500 0 0 1 0 6.800M18 14.200a6.500 6.500 0 0 1 3.500 5.800"/>'),
 'person': svg('<path d="M21 12a8 8 0 0 1-11.600 7.100L4 20l1-4.600A8 8 0 1 1 21 12z"/>'),
 'ai': svg('<path d="M11 4l1.800 4.700L17.500 10.500l-4.700 1.800L11 17l-1.800-4.700L4.500 10.500l4.700-1.800zM19 15v4M17 17h4"/>'),
 'phone': svg('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>'),
 'pension': svg('<path d="M4 20h16M7 17v-5m5 5V9m5 8V5"/>'),
 'umbrella': svg('<path d="M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9zM12 12v6a2 2 0 0 0 4 0"/>'),
 'calendar': svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
 'star': svg('<path d="M12 3.500l2.700 5.500 6 .900-4.350 4.200 1 6-5.350-2.800-5.350 2.800 1-6L3.300 9.900l6-.900z"/>'),
 'yes': '<svg class="mark yes" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>',
 'no': '<svg class="mark no" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>',
 'na': '<svg class="mark na" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 12h10"/></svg>',
}

def rowhead(icon, text): return '<span class="crit">%s<span>%s</span></span>' % (I[icon], text)
def val(v, n=''): return '<b>%s</b>%s' % (v, '<small>%s</small>' % n if n else '')
def badge(text, up='', logo=''):
    if logo: return '<img class="brand-badge" src="%sassets/logos/%s" alt="" width="40" height="40" loading="lazy" decoding="async">' % (up, logo)
    return '<span class="brand-badge" aria-hidden="true">%s</span>' % text

def table(cid, cap, head, rows, offer_cols=(), cls=''):
    th = ''.join('<th scope="col"%s>%s</th>' % (' class="is-offer"' if i - 1 in offer_cols else '', h) for i, h in enumerate(head))
    body = ''.join('<tr><th scope="row">%s</th>%s</tr>' % (r[0], ''.join('<td%s>%s</td>' % (' class="is-offer"' if i in offer_cols else '', c) for i, c in enumerate(r[1:]))) for r in rows)
    return ('<div class="partners-table criteria-table %s" role="region" tabindex="0" aria-labelledby="%s"><table><caption id="%s">%s</caption><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>'
            % (cls, cid, cid, cap, th, body))

def card(kind, name, points, steps, terms, href, cta, badge_html):
    """An offer in scan-first form: one line per benefit, the number first."""
    pts = ''.join('<li>%s<span><b>%s</b> %s</span></li>' % (I[i], b, t) for i, b, t in points)
    ol = ('<ol>%s</ol>' % ''.join('<li>%s</li>' % x for x in steps)) if steps else ''
    return ('<div class="offer-card"><div class="offer-brand">%s<div><p class="partner-kind">%s</p><h3>%s</h3></div></div><ul class="offer-points">%s</ul>%s<p class="partner-terms">%s</p>'
            '<a class="btn btn-primary" rel="sponsored noopener" target="_blank" href="%s">%s</a></div>') % (badge_html, kind, name, pts, ol, terms, href, cta)

def tldr(label, items):
    return ''  # the hero tiles and the offer cards already say this once

def mono(text):
    return '<span class="row-logo mono" aria-hidden="true">%s</span>' % text

# ---------- data ----------
# ONE ZERO plans, from onezerobank.com/plans (read 2026-12-01).
PLAN_ROWS = [  # (he, en, Zero, One, One+, One Business)
 ('פטור מורחב מעמלות עו״ש', 'Wide exemption from account fees', 1, 1, 1, 1),
 ('פיקדונות בריבית, על כל סכום', 'Interest-bearing deposits, on any amount', 1, 1, 1, 1),
 ('כרטיס בלי עמלות מט״ח', 'Card with no foreign-currency fees', 0, 1, 1, 1),
 ('בלי דמי כרטיס', 'No card fee', 0, 1, 1, 1),
 ('בלי עמלה על המרת מט״ח בחשבון', 'No fee on currency conversion in the account', 0, 1, 1, 1),
 ('עמלות מסחר מוזלות בניירות ערך', 'Reduced securities trading fees', 0, 1, 1, 1),
 ('10 פעולות קנייה ומכירה בני״ע בחינם בחודש', '10 free securities trades a month', 0, 0, 1, 0),
 ('בלי דמי ניהול ומשמרת בהשקעות', 'No custody or management fee on investments', 1, 1, 1, 1),
 ('בלי עמלת ערבות בנקאית', 'No bank-guarantee fee', 0, 1, 1, 1),
 ('צ׳ק אפ פיננסי יומי', 'Daily financial check-up', 0, 1, 1, 1),
 ('ייעוץ פנסיוני', 'Pension advice', 0, 1, 1, 1),
 ('תובנות מותאמות אישית', 'Personalised insights', 0, 1, 1, 1),
]
PLANS = {
 'he': [('Zero', 'תשלום לפי שימוש', 'בלי עמלות עו״ש עיקריות ובלי דמי ניהול ומשמרת. מחויבים רק על מה שמשתמשים.', 'למי שרוצה חשבון בלי תשלום חודשי קבוע.'),
        ('One', 'חינם בהעברת 5,000 ₪ בחודש, אחרת 49 ₪', 'בלי עמלות עו״ש ודמי כרטיס, כרטיס וחשבון בלי עמלות מט״ח, ופיקדונות בריבית.', 'למי שמעביר לחשבון 5,000 ₪ בחודש, ומשלם או קונה במט״ח.'),
        ('One+', 'חינם בהעברת 10,000 ₪ בחודש, אחרת 89 ₪', 'כל מה שב-One, ועוד 10 פעולות בניירות ערך בחינם בכל חודש.', 'למי שמעביר 10,000 ₪ בחודש וקונה ניירות ערך כמה פעמים בחודש.'),
        ('One Business', 'חינם בהעברת 5,000 ₪ בחודש, אחרת 49 ₪', 'ניהול מע״מ אוטומטי וחשבוניות דיגיטליות, וכל מה שב-One.', 'לעצמאים ולעסקים קטנים שאינם תאגידים.')],
 'en': [('Zero', 'Pay as you use', 'No main account fees and no custody or management fee. You pay only for what you use.', 'For anyone who wants an account with no fixed monthly payment.'),
        ('One', 'Free with ₪5,000 transferred a month, otherwise ₪49', 'No account or card fees, a card and account with no foreign-currency fees, and interest-bearing deposits.', 'For anyone who transfers ₪5,000 a month in, and pays or buys in foreign currency.'),
        ('One+', 'Free with ₪10,000 transferred a month, otherwise ₪89', 'Everything in One, plus 10 free securities trades every month.', 'For anyone who transfers ₪10,000 a month in and buys securities several times a month.'),
        ('One Business', 'Free with ₪5,000 transferred a month, otherwise ₪49', 'Automatic VAT handling and digital invoices, plus everything in One.', 'For freelancers and small businesses that are not corporations.')],
}
# Monthly prices of the account tracks, from Supermarker (TheMarker), "Bank fees reform" page, read 2026-12-01.
BANK_FEES = [('onezero.png', 'ONE ZERO', 'ONE ZERO', '0', '0', '0'), ('hapoalim.png', 'הפועלים', 'Hapoalim', '10', '22', '17.22'), ('leumi.png', 'לאומי', 'Leumi', '10', '25', '18.4'),
             ('discount.png', 'דיסקונט', 'Discount', '9', '25', '19.8'), ('mizrahi.png', 'מזרחי טפחות', 'Mizrahi Tefahot', '10', '29', '18'), ('fibi.png', 'הבינלאומי', 'First International', '9', '26', '17.22'),
             ('mercantile.png', 'מרכנתיל', 'Mercantile', '8.5', '26.5', '19.8'), ('massad.png', 'מסד', 'Massad', '10', '30', '17.22'), ('yahav.png', 'יהב', 'Yahav', '10', '20', '17.22'), ('bankjerusalem.co.il.png', 'ירושלים', 'Bank of Jerusalem', '9.5', '9.5', '14.9')]

BROKERS = [('פסגות טרייד', 'Psagot Trade', 'psagot.co.il.png', '', ''), ('IBI טרייד', 'IBI Trade', 'ibi.co.il.png', '', ''), ('מיטב טרייד', 'Meitav Trade', 'meitav.png', '', ''),
           ('אקסלנס טרייד', 'Excellence Trade', 'excellence.svg', '', ''), ('אלטשולר שחם', 'Altshuler Shaham', 'altshuler.png', '', '')]
# (row, column) pairs holding the lowest figure in their row.
BEST = {(0, 0), (0, 4), (1, 0), (1, 3), (1, 4), (2, 3), (3, 2), (3, 4)}
TRADE = {
 'he': [
  ('fee', 'דמי טיפול חודשיים', [('0 ₪', 'ללא הגבלת זמן'), ('פטור לשנתיים', 'אחר כך 15 ₪, מתקזז מול עמלות'), ('פטור ל-3 שנים', 'אחר כך 15 ₪, מתקזז מול עמלות'), ('פטור לשנתיים', 'אחר כך 15 ₪, מתקזז מול עמלות'), ('0 ₪', 'בלי מועד סיום, ניתן לשינוי')]),
  ('il', 'קנייה ומכירה בישראל', [('0.07%', 'לפעולה'), ('0.08%', 'מינימום 2.35 ₪'), ('0.08%', 'מינימום 4.65 ₪'), ('0.07%', 'מינימום 3 ₪'), ('0.07%', 'מינימום 2.9 ₪')]),
  ('globe', 'קנייה ומכירה בארה״ב', [('1 סנט למניה', 'מינימום 6.5 דולר'), ('1 סנט למניה', 'מינימום 7.5 דולר'), ('1 סנט למניה', 'מינימום 7.5 דולר'), ('1 סנט למניה', 'מינימום 5 דולר'), ('1 סנט למניה', 'מינימום 6 דולר')]),
  ('deposit', 'הפקדה ראשונית', [('10,000 ₪', ''), ('15,000 ₪', ''), ('5,000 ₪', ''), ('10,000 ₪', ''), ('5,000 ₪', '')]),
  ('plus', 'תוספות', [('חדר מסחר זמין', 'ארץ וחו״ל במערכת אחת'), ('חדר מסחר עד 23:00', 'גם בטלפון'), ('קורס שוק ההון', 'ספריית VOD ל-3 חודשים'), ('המרת מט״ח בעלות קבועה', 'בלי דמי משמרת'), ('הוראת קבע להשקעה', 'שברי מניות, קורס')]),
 ],
 'en': [
  ('fee', 'Monthly account fee', [('₪0', 'No time limit'), ('Waived for 2 years', 'Then ₪15, offset by trading fees'), ('Waived for 3 years', 'Then ₪15, offset by trading fees'), ('Waived for 2 years', 'Then ₪15, offset by trading fees'), ('₪0', 'No end date, may change')]),
  ('il', 'Buying and selling in Israel', [('0.07%', 'Per trade'), ('0.08%', '₪2.35 minimum'), ('0.08%', '₪4.65 minimum'), ('0.07%', '₪3 minimum'), ('0.07%', '₪2.9 minimum')]),
  ('globe', 'Buying and selling in the US', [('1 cent per share', '6.5 USD minimum'), ('1 cent per share', '7.5 USD minimum'), ('1 cent per share', '7.5 USD minimum'), ('1 cent per share', '5 USD minimum'), ('1 cent per share', '6 USD minimum')]),
  ('deposit', 'First deposit', [('₪10,000', ''), ('₪15,000', ''), ('₪5,000', ''), ('₪10,000', ''), ('₪5,000', '')]),
  ('plus', 'Extras', [('Trading desk available', 'Israel and abroad in one system'), ('Trading desk until 23:00', 'By phone too'), ('Capital-markets course', 'VOD library for 3 months'), ('Fixed-cost currency conversion', 'No custody fee'), ('Standing order to invest', 'Fractional shares, a course')]),
 ],
}
STAND = {
 'he': ('במה בולט', [('ליווי אנושי', 'מומחי תזרים'), ('מחיר', 'המנוי הזול ביותר'), ('חינם', 'מסלול ידני ו-API'), ('רוחב', 'פנסיה, ביטוחים ומשכנתא'), ('חיבור', '15 גופים')]),
 'en': ('Where it stands out', [('Human guidance', 'Cash-flow experts'), ('Price', 'Cheapest paid plan'), ('Free', 'Manual plan and API'), ('Breadth', 'Pension, insurance and mortgage'), ('Connection', '15 institutions')]),
}
ACCOUNTS = {
 'he': dict(cols=['חשבון', 'דמי טיפול ומשמרת', 'קנייה ומכירה בישראל', 'קנייה ומכירה בארה״ב', 'הפקדה ראשונית', 'כדאי לדעת'], low='הנמוך בעמודה', rows=[
  ('פסגות טרייד', 'psagot.co.il.png', '', [('0 ₪', 'ללא הגבלת זמן'), ('0.07%', 'לפעולה', 1), ('1 סנט למניה', 'מינימום 6.5 דולר'), ('10,000 ₪', ''), ('חדר מסחר זמין', 'ארץ וחו״ל במערכת אחת')]),
  ('IBI טרייד', 'ibi.co.il.png', '', [('פטור לשנתיים', 'אחר כך 15 ₪ בחודש, מתקזז מול עמלות'), ('0.08%', 'מינימום 2.35 ₪'), ('1 סנט למניה', 'מינימום 7.5 דולר'), ('15,000 ₪', ''), ('חדר מסחר עד 23:00', 'גם בטלפון')]),
  ('מיטב טרייד', 'meitav.png', '', [('פטור ל-3 שנים', 'אחר כך 15 ₪ בחודש, מתקזז מול עמלות'), ('0.08%', 'מינימום 4.65 ₪'), ('1 סנט למניה', 'מינימום 7.5 דולר'), ('5,000 ₪', ''), ('קורס שוק ההון', 'ספריית VOD ל-3 חודשים')]),
  ('אקסלנס טרייד', 'excellence.svg', '', [('פטור לשנתיים', 'אחר כך 15 ₪ בחודש, מתקזז מול עמלות'), ('0.07%', 'מינימום 3 ₪', 1), ('1 סנט למניה', 'מינימום 5 דולר'), ('10,000 ₪', ''), ('המרת מט״ח בעלות קבועה', '')]),
  ('אלטשולר שחם טרייד', 'altshuler.png', '', [('0 ₪', 'בלי מועד סיום, ניתן לשינוי'), ('0.07%', 'מינימום 2.9 ₪', 1), ('1 סנט למניה', 'מינימום 6 דולר'), ('5,000 ₪', ''), ('הוראת קבע להשקעה', 'שברי מניות, קורס')]),
  ('אינטראקטיב ישראל', '', 'IB', [('0 ₪', 'בלי דמי טיפול ובלי דמי משמרת'), ('אין', 'בלי מסחר בבורסת תל אביב'), ('1 סנט למניה', 'מינימום 2.5 דולר', 1), ('בלי מינימום', '', 1), ('כ-160 שווקים בחו״ל', 'פיקוח ומיסוי שונים מבית השקעות ישראלי')]),
  ('בנק הפועלים', 'hapoalim.png', '', [('בלי דמי טיפול', 'דמי משמרת 0.6% בישראל, 0.8% בחו״ל'), ('0.4%', 'תעריף ספר'), ('0.3%', 'מינימום 20 דולר'), ('דרך חשבון הבנק', ''), ('המחיר נקבע בהצעה אישית', '')]),
  ('בנק לאומי', 'leumi.png', '', [('בלי דמי טיפול', 'דמי משמרת 0.6% בישראל, 0.8% בחו״ל'), ('0.4%', 'תעריף ספר'), ('0.3%', 'מינימום 24 דולר'), ('דרך חשבון הבנק', ''), ('המחיר נקבע בהצעה אישית', '')]),
  ('בנק דיסקונט', 'discount.png', '', [('בלי דמי טיפול', 'דמי משמרת 0.8%'), ('0.4%', 'תעריף ספר'), ('0.59%', 'מינימום 23.5 דולר'), ('דרך חשבון הבנק', ''), ('המחיר נקבע בהצעה אישית', '')]),
  ('מזרחי טפחות', 'mizrahi.png', '', [('בלי דמי טיפול', 'דמי משמרת 0.7% בישראל, 0.78% בחו״ל'), ('0.52%', 'תעריף ספר'), ('0.3%', 'מינימום 25 דולר'), ('דרך חשבון הבנק', ''), ('המחיר נקבע בהצעה אישית', '')])]),
 'en': dict(cols=['Account', 'Account and custody fees', 'Buying and selling in Israel', 'Buying and selling in the US', 'First deposit', 'Good to know'], low='Lowest in the column', rows=[
  ('Psagot Trade', 'psagot.co.il.png', '', [('₪0', 'No time limit'), ('0.07%', 'Per trade', 1), ('1 cent per share', '6.5 USD minimum'), ('₪10,000', ''), ('Trading desk available', 'Israel and abroad in one system')]),
  ('IBI Trade', 'ibi.co.il.png', '', [('Waived for 2 years', 'Then ₪15 a month, offset by trading fees'), ('0.08%', '₪2.35 minimum'), ('1 cent per share', '7.5 USD minimum'), ('₪15,000', ''), ('Trading desk until 23:00', 'By phone too')]),
  ('Meitav Trade', 'meitav.png', '', [('Waived for 3 years', 'Then ₪15 a month, offset by trading fees'), ('0.08%', '₪4.65 minimum'), ('1 cent per share', '7.5 USD minimum'), ('₪5,000', ''), ('Capital-markets course', 'VOD library for 3 months')]),
  ('Excellence Trade', 'excellence.svg', '', [('Waived for 2 years', 'Then ₪15 a month, offset by trading fees'), ('0.07%', '₪3 minimum', 1), ('1 cent per share', '5 USD minimum'), ('₪10,000', ''), ('Fixed-cost currency conversion', '')]),
  ('Altshuler Shaham Trade', 'altshuler.png', '', [('₪0', 'No end date, may change'), ('0.07%', '₪2.9 minimum', 1), ('1 cent per share', '6 USD minimum'), ('₪5,000', ''), ('Standing order to invest', 'Fractional shares, a course')]),
  ('Interactive Israel', '', 'IB', [('₪0', 'No account fee and no custody fee'), ('None', 'No trading on the Tel Aviv exchange'), ('1 cent per share', '2.5 USD minimum', 1), ('No minimum', '', 1), ('About 160 markets abroad', 'Supervision and tax differ from an Israeli investment house')]),
  ('Bank Hapoalim', 'hapoalim.png', '', [('No account fee', 'Custody fee 0.6% in Israel, 0.8% abroad'), ('0.4%', 'List price'), ('0.3%', '20 USD minimum'), ('Through the bank account', ''), ('The price is set in a personal offer', '')]),
  ('Bank Leumi', 'leumi.png', '', [('No account fee', 'Custody fee 0.6% in Israel, 0.8% abroad'), ('0.4%', 'List price'), ('0.3%', '24 USD minimum'), ('Through the bank account', ''), ('The price is set in a personal offer', '')]),
  ('Bank Discount', 'discount.png', '', [('No account fee', 'Custody fee 0.8%'), ('0.4%', 'List price'), ('0.59%', '23.5 USD minimum'), ('Through the bank account', ''), ('The price is set in a personal offer', '')]),
  ('Mizrahi Tefahot', 'mizrahi.png', '', [('No account fee', 'Custody fee 0.7% in Israel, 0.78% abroad'), ('0.52%', 'List price'), ('0.3%', '25 USD minimum'), ('Through the bank account', ''), ('The price is set in a personal offer', '')])]),
}

PLAT_BADGE = {'RiseUp': 'R', 'Shavve': 'S', 'Moneytor': 'M', 'FamilyBiz': 'F', 'Cover': 'C', 'MyFinanda': 'MF'}
PLAT_LOGO = {'RiseUp': 'riseup.co.il.png', 'Shavve': 'shavve.io.png', 'Moneytor': 'moneytor.co.il.png', 'FamilyBiz': 'familybiz.co.il.png', 'Cover': 'cover.co.il.png'}
# Short forms for the cash-flow table: one bold value and at most a few words under it.
SHORT = {
 'he': {
  '44–55 ₪ (שנתי/חודשי), אחרי חודש חינם': ('44–55 ₪', 'חודש ראשון חינם'),
  '19 ₪ (Pro), אחרי 30 יום חינם': ('19 ₪', '30 יום חינם'),
  '49 ₪ (פרימיום, אחרי 7 ימי ניסיון). בסיסי ידני: 0 ₪': ('49 ₪', '7 ימי ניסיון'),
  '29.2 ₪ (פרימיום, בתשלום שנתי). בסיסי: 0 ₪': ('29.2 ₪', 'בתשלום שנתי'),
  'המחירון לא זמין כרגע': ('לא זמין', ''),
  'בנקאות פתוחה מורשית, בלי סיסמה': ('בנקאות פתוחה', ''),
  'בנקאות פתוחה מורשית, קריאה בלבד': ('בנקאות פתוחה', 'קריאה בלבד'),
  'בן או בת זוג בחינם': ('בן/בת זוג', 'בחינם'),
  'מומחי תזרים, בוואטסאפ': ('מומחי תזרים', ''),
  'הפניה למומחים בתשלום': ('הפניה למומחים', 'בתשלום'),
  'ביטוח ופנסיה דרך סוכנות מורשית': ('סוכנות ביטוח', ''),
  'חיבור ה-AI שלכם': ('AI משלכם', ''),
  'API ו-MCP בפרימיום': ('API ו-MCP', 'בפרימיום'),
  'iOS, אנדרואיד ודפדפן': ('iOS, Android', 'ודפדפן'),
  'iOS ודפדפן': ('iOS', 'ודפדפן'),
  'בחבילות בתשלום': ('בתשלום', ''),
 },
 'en': {
  '₪44–55 (yearly/monthly), after a free month': ('₪44–55', 'first month free'),
  '₪19 (Pro), after 30 free days': ('₪19', '30 days free'),
  '₪49 (Premium, after a 7-day trial). Manual basic: ₪0': ('₪49', '7-day trial'),
  '₪29.2 (Premium, billed yearly). Basic: ₪0': ('₪29.2', 'billed yearly'),
  'Price list not available right now': ('Not available', ''),
  'Licensed open banking, no password': ('Open banking', ''),
  'Licensed open banking, read only': ('Open banking', 'read only'),
  'partner free': ('Partner', 'free'),
  'cash-flow experts, on WhatsApp': ('Cash-flow experts', ''),
  'Referral to paid experts': ('Expert referral', 'paid'),
  'Insurance and pension through a licensed agency': ('Insurance agency', ''),
  'connect your own AI': ('Your own AI', ''),
  'API and MCP in Premium': ('API and MCP', 'in Premium'),
  'iOS, Android and web': ('iOS, Android', 'and web'),
  'iOS and web': ('iOS', 'and web'),
  'in paid packages': ('Paid plans', ''),
 },
}

LABEL = {'he': {'כל הבנקים והכרטיסים במקום אחד': 'הכול במקום אחד', 'מפוקח כנותן שירות מידע פיננסי': 'מפוקח'},
         'en': {'All banks and cards in one place': 'Everything in one place', 'Licensed as a financial information service': 'Licensed'}}
PLATFORMS = ['RiseUp', 'Shavve', 'Moneytor', 'FamilyBiz', 'MyFinanda']
PLAT_ROWS = [(0, 'fee'), (1, 'calendar'), (3, 'bank'), (4, 'link'), (6, 'shield'), (7, 'flow'), (8, 'pension'), (9, 'umbrella'), (11, 'family'), (12, 'person'), (13, 'ai'), (14, 'phone')]

def platform_table(lang):
    s = open('../scripts/site/content/compare-sections.%s.partial' % lang, encoding='utf-8').read()
    t = s[s.index('<table'):s.index('</table>')]
    clean = lambda x: re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', x))).strip()
    heads = [clean(h) for h in re.findall(r'<th[^>]*>(.*?)</th>', t.split('</thead>')[0], flags=re.S)]
    rows = [[clean(c) for c in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', r, flags=re.S)] for r in re.findall(r'<tr[^>]*>(.*?)</tr>', t.split('</thead>')[1], flags=re.S)]
    rows = [r for r in rows if len(r) == len(heads)]
    cols = [heads.index(n) for n in PLATFORMS]
    yes, no, na = (('כן', 'לא', 'לא צוין') if lang == 'he' else ('Yes', 'No', 'Not stated'))
    def cell(v):
        if v.startswith(na): return I['na'] + '<small>%s</small>' % na
        if v == yes or v.startswith(yes + ' ') or v.startswith(yes + ','):
            rest = v[len(yes):].lstrip(' ,')
            if rest in SHORT[lang]: rest = ' '.join(x for x in SHORT[lang][rest] if x)
            return I['yes'] + ('<small>%s</small>' % rest if rest else '<span class="sr">%s</span>' % yes)
        if v == no:
            return I['no'] + '<span class="sr">%s</span>' % no
        if v in SHORT[lang]: return val(*SHORT[lang][v])
        head = re.split(r'\s\(|\.\s|,\s', v, maxsplit=1)[0]
        return val(head.strip(), v[len(head):].lstrip(' (.,').replace(')', '').strip())
    out = []
    for idx, icon in PLAT_ROWS:
        r = rows[idx]
        out.append([rowhead(icon, LABEL[lang].get(r[0], r[0]))] + [cell(r[c]) for c in cols])
    return out

T = {
 'he': dict(nav='הטבות', title='הטבות הצטרפות והשוואות · Penny',
   desc='הטבות הצטרפות ל-ONE ZERO, לפסגות טרייד, ל-IBI ול-RiseUp, עם השוואה קצרה וברורה: מסלולי הבנק ומחירי הבנקים, עמלות חשבונות המסחר, ופיצ׳רים של פלטפורמות ניהול הכסף.',
   h1='הטבות הצטרפות', lead='ההטבה של כל גוף, והשוואה שלו מול המתחרים.',
   note='קישורי שותפים: אם תצטרפו דרכם, ייתכן שנקבל עמלה או הטבה. זו לא המלצה ולא ייעוץ פיננסי.',
   tabs=['בנק', 'חשבון מסחר', 'ניהול תזרים'], tabs_label='תחומים',
   bank=dict(kind='בנק דיגיטלי', name='ONE ZERO', desc='עד 1,150 ₪ ב-BUYME על פתיחת חשבון.',
     steps=['מורידים את האפליקציה ופותחים חשבון One או ‎+One', 'מזינים את הקוד <bdi dir="ltr"><b>SBRARZA3</b></bdi> במסך "ניהול הטבות"', 'מעבירים לחשבון 500 ₪ תוך 90 ימים'],
     terms='ההטבות כפופות לתנאי המבצעים באתר הבנק.', cta='לפתיחת חשבון ב-ONE ZERO',
     plans_h='ארבעת המסלולים של ONE ZERO', plans_more='ההבדלים בין המסלולים', plans_cap='מה כלול בכל מסלול', feature='מה כלול',
     fees_h='המסלולים של ONE ZERO מול עשרה בנקים', fees_cap='מחיר חודשי ודמי כרטיס', cols=['חשבון', 'מחיר חודשי', 'דמי כרטיס אשראי'],
     src='המסלולים לפי אתר ONE ZERO, והמחירים בבנקים לפי סופרמרקר (דהמרקר), נכון ל-1 בדצמבר 2026. ב-ONE ZERO אין מסלולי עמלות: ב-One וב-One+ החשבון חינם בהעברה חודשית, ואחרת 49 או 89 ₪. לפי בנק ישראל, המסלולים בבנקים יוחלפו ב-1 ביולי 2027 בעמלה אחת של עד 10 ₪ בחודש. הטבלה כוללת את כל הבנקים שבהשוואת סופרמרקר ואת פפר, לפי האתר שלו. פאגי ואוצר החייל הם חלק מהבינלאומי, איגוד מוזג למזרחי טפחות, ובנק אש עדיין פועל בהזמנה בלבד.'),
   trade=dict(h='שישה חשבונות מסחר, קריטריון בכל שורה', cap='חשבונות מסחר עצמאי', crit='קריטריון',
     psagot=dict(kind='חשבון מסחר', name='פסגות טרייד', desc='200 ₪ לחשבון המסחר, ופטור מדמי טיפול ללא הגבלת זמן.', terms='בהפקדה של 10,000 ₪ לפחות ופעילות של 90 יום, לפי התנאים בדף ההצטרפות.', cta='לפתיחת חשבון בפסגות'),
     ibi=dict(kind='חשבון מסחר', name='IBI טרייד', desc='חבילת הטבות למצטרפים עם קוד הפניה, ופטור מדמי טיפול לשנתיים.', terms='פירוט ההטבות מוצג בתהליך ההצטרפות.', cta='לפתיחת חשבון ב-IBI'),
     src='נבדק ב-1 בדצמבר 2026 מול דף ההצטרפות של פסגות טרייד ומול השוואת סופרמרקר (דהמרקר). הנתונים של Fair ועמלת ארה״ב של פסגות מאתרי השוואה בלבד. תעריפים ומבצעים משתנים: בדקו בדף ההצטרפות לפני הפתיחה.'),
   riseup=dict(kind='מעקב תזרים במנוי', name='RiseUp', desc='מעקב תזרים חודשי בוואטסאפ ובאפליקציה, עם ליווי של מומחי תזרים.', terms='ההנחה ניתנת למצטרפים חדשים דרך הקישור, לפי התנאים בדף ההצטרפות. אחריה המחיר הרגיל.', cta='להצטרפות ל-RiseUp',
     h='פלטפורמות לניהול תזרים: השוואה', cap='פלטפורמות לניהול כסף', crit='פיצ׳ר',
     src='לפי מה שכל מוצר מפרסם על עצמו באתר שלו או בחנות האפליקציות. "לא צוין" פירושו שלא מצאנו מידע, לא שהיכולת חסרה.')),
 'en': dict(nav='Offers', title='Sign-up offers and comparisons · Penny',
   desc='Sign-up offers for ONE ZERO, Psagot Trade, IBI and RiseUp, with comparisons of bank plans and fees, trading-account fees and money-platform features.',
   h1='Sign-up offers', lead='What each provider offers, and how it compares with its competitors.',
   note='Affiliate links: if you sign up through them, we may earn a commission or a benefit. This is not a recommendation or financial advice.',
   tabs=['Bank', 'Trading account', 'Cash flow'], tabs_label='Fields',
   bank=dict(kind='Digital bank', name='ONE ZERO', desc='Up to ₪1,150 in BUYME credit for opening an account.',
     steps=['Download the app and open a One or One+ account', 'Enter the code <b>SBRARZA3</b> on the "Manage benefits" screen', 'Transfer ₪500 into the account within 90 days'],
     terms='Benefits are subject to the promotion terms on the bank\'s site.', cta='Open a ONE ZERO account',
     plans_h='The four ONE ZERO plans', plans_more='How the plans differ', plans_cap='What each plan includes', feature='Included',
     fees_h='The ONE ZERO plans next to ten banks', fees_cap='Monthly price and card fee', cols=['Account', 'Monthly price', 'Credit card fee'],
     src='Plans per the ONE ZERO site, and bank prices per Supermarker (TheMarker), as of 1 December 2026. ONE ZERO has no fee tracks: on One and One+ the account is free with a monthly transfer, otherwise ₪49 or ₪89. According to the Bank of Israel, the tracks at the banks will be replaced on 1 July 2027 by a single fee of up to ₪10 a month. The table covers every bank in the Supermarker comparison, plus Pepper per its own site. Pagi and Otsar Hahayal are part of First International, Union was merged into Mizrahi Tefahot, and Esh Bank is still invitation-only.'),
   trade=dict(h='Six trading accounts, one criterion per row', cap='Self-directed trading accounts', crit='Criterion',
     psagot=dict(kind='Trading account', name='Psagot Trade', desc='₪200 into the trading account, and no account fee with no time limit.', terms='With a deposit of at least ₪10,000 and 90 days of activity, per the terms on the sign-up page.', cta='Open a Psagot account'),
     ibi=dict(kind='Trading account', name='IBI Trade', desc='A benefits package for people joining with a referral code, and no account fee for two years.', terms='The benefits are detailed during sign-up.', cta='Open an IBI account'),
     src='Checked on 1 December 2026 against the Psagot Trade sign-up page and the Supermarker (TheMarker) comparison. The figures for Fair, and the US fee for Psagot, come from comparison sites only. Fees and promotions change: check the sign-up page before you open an account.'),
   riseup=dict(kind='Cash-flow subscription', name='RiseUp', desc='Monthly cash-flow tracking on WhatsApp and in the app, with cash-flow experts to talk to.', terms='The discount is for new members joining through the link, per the terms on the sign-up page. After it the regular price applies.', cta='Join RiseUp',
     h='Cash-flow platforms compared', cap='Money platforms', crit='Feature',
     src='Based on what each product publishes about itself on its site or in the app store. "Not stated" means we found no information, not that the capability is missing.')),
}


X = {
 'he': dict(short='בקצרה', lowest='הנמוך בשורה',
   bank_tldr=[('עד 1,150 ₪', 'ב-BUYME על פתיחת חשבון'), ('0 ₪', 'במסלול One, בהעברת 5,000 ₪ בחודש'), ('8.5 עד 30 ₪', 'בחודש על מסלול בבנקים האחרים')],
   bank_points=[('gift', 'עד 1,150 ₪', 'ב-BUYME'), ('card', '0 ₪', 'דמי כרטיס ועמלות מט״ח ב-One'), ('fee', '0 ₪', 'עמלות עו״ש ב-One, בהעברת 5,000 ₪ בחודש')],
   trade_tldr=[],
   psagot_points=[('gift', '200 ₪', 'לחשבון המסחר'), ('fee', '0 ₪', 'דמי טיפול, ללא הגבלת זמן'), ('deposit', '10,000 ₪', 'הפקדה ראשונית מינימלית')],
   psagot_terms='המתנה ניתנת אחרי הפקדה של 10,000 ₪ לפחות ו-90 יום של פעילות. סגירת החשבון לפני כן מחזירה אותה. אין כפל מבצעים.',
   ibi_points=[('gift', '300 ₪', 'לחשבון המסחר'), ('fee', 'שנתיים', 'בלי דמי טיפול'), ('deposit', '15,000 ₪', 'הפקדה ראשונית מינימלית')],
   ibi_terms='ללקוחות חדשים, אחרי הפקדה של 15,000 ₪, כשהחשבון נשאר פתוח 90 יום. עד 31.12.2026. אחרי שנתיים דמי הטיפול הם 15 ₪ בחודש, ומתקזזים מול עמלות.',
   trade_h='עשרה חשבונות מסחר: בתי השקעות ובנקים',
   trade_src='נבדק ב-1 בדצמבר 2026. פסגות: האתר הרשמי ודף ההצטרפות. IBI: דף "חבר מביא חבר" הרשמי. כל השאר, ובהם אינטראקטיב ישראל וארבעת הבנקים: השוואת חשבונות המסחר של סופרמרקר (דהמרקר), תשעת החשבונות שהיא כוללת. בבנקים מוצג תעריף הספר, ואפשר לקבל הצעה אישית נמוכה ממנו. תעריפים ומבצעים משתנים: בדקו בדף ההצטרפות לפני הפתיחה.',
   rise_tldr=[('חודש ראשון חינם', 'למצטרפים דרך הקישור'), ('50% הנחה', 'על החודשיים שאחריו'), ('44 עד 55 ₪', 'המחיר החודשי הרגיל')],
   rise_points=[('gift', 'חודש ראשון', 'חינם'), ('fee', '50% הנחה', 'על החודשיים שאחריו'), ('person', 'ליווי', 'של מומחי תזרים, בוואטסאפ'), ('family', 'בן או בת זוג', 'בחינם')]),
 'en': dict(short='In short', lowest='Lowest in the row',
   bank_tldr=[('Up to ₪1,150', 'in BUYME credit for opening an account'), ('₪0', 'on the One plan, with ₪5,000 transferred a month'), ('₪8.5 to ₪30', 'a month for a track at the other banks')],
   bank_points=[('gift', 'Up to ₪1,150', 'in BUYME credit'), ('card', '₪0', 'card fee and foreign-currency fees on One'), ('fee', '₪0', 'account fees on One, with ₪5,000 transferred a month')],
   trade_tldr=[('₪200', 'gift at Psagot Trade'), ('₪300', 'gift at IBI Trade'), ('0.07% to 0.08%', 'to buy and sell in Israel, at all five')],
   psagot_points=[('gift', '₪200', 'into the trading account'), ('fee', '₪0', 'account fee, with no time limit'), ('deposit', '₪10,000', 'minimum first deposit')],
   psagot_terms='The gift is paid after a deposit of at least ₪10,000 and 90 days of activity. Closing the account before then returns it. Promotions cannot be combined.',
   ibi_points=[('gift', '₪300', 'into the trading account'), ('fee', '2 years', 'with no account fee'), ('deposit', '₪15,000', 'minimum first deposit')],
   ibi_terms='For new customers, after a ₪15,000 deposit, with the account kept open for 90 days. Until 31 December 2026. After two years the account fee is ₪15 a month, offset by trading fees.',
   trade_h='Ten trading accounts: investment houses and banks',
   trade_src='Checked on 1 December 2026. Psagot: its official site and sign-up page. IBI: its official refer-a-friend page. All the others, including Interactive Israel and the four banks: the Supermarker (TheMarker) trading-account comparison, all nine accounts it lists. For the banks the list price is shown, and a personal offer can be lower. Fees and promotions change: check the sign-up page before you open an account.',
   rise_tldr=[('First month free', 'when you join through the link'), ('50% off', 'the two months after it'), ('₪44 to ₪55', 'the regular monthly price')],
   rise_points=[('gift', 'First month', 'free'), ('fee', '50% off', 'the two months after it'), ('person', 'Guidance', 'from cash-flow experts, on WhatsApp'), ('family', 'A partner', 'at no extra cost')]),
}

META = {'he': ('הקישורים בדף הם קישורי שותפים', 'עודכן ב-1 בדצמבר 2026'), 'en': ('The links on this page are affiliate links', 'Updated 1 December 2026')}
HASHES = ['bank', 'trading', 'cashflow']
FAQ = {
 'he': ('שאלות על ההטבות', [
   ('ההטבה מגיעה גם למי שכבר לקוח?', 'לא. ב-IBI ובפסגות טרייד ההטבה ניתנת רק ללקוח חדש שמשלים את ההצטרפות דרך הקישור, וב-RiseUp ההנחה היא למצטרפים חדשים. ב-ONE ZERO התנאים מופיעים בדף המבצע של הבנק.'),
   ('כמה צריך להפקיד כדי לקבל אותה?', 'בפסגות טרייד 10,000 ₪ לפחות, וב-IBI 15,000 ₪ לפחות. ב-ONE ZERO מעבירים לחשבון 500 ₪ תוך 90 ימים ומזינים את הקוד.'),
   ('מתי מקבלים את המתנה?', 'בפסגות טרייד אחרי 90 יום של פעילות בחשבון. ב-IBI ההטבה מותנית בכך שהחשבון נשאר פתוח 90 ימים לפחות. ב-ONE ZERO נשלח קוד נוסף לבחירת הטבת ההצטרפות אחרי שעומדים בתנאים.'),
   ('מה קורה אם סוגרים את החשבון מוקדם?', 'בפסגות טרייד, סגירה לפני שעברו 90 ימים מחייבת בהחזר מלא של ההטבה. ב-IBI החברה רשאית לחייב בהחזר שלה.'),
   ('מה קורה כשתקופת ההטבה נגמרת?', 'ב-IBI, אחרי שנתיים בלי דמי טיפול משלמים 15 ₪ בחודש, שמתקזזים מול עמלות המסחר. ב-RiseUp חוזרים למחיר הרגיל, 44 עד 55 ₪ בחודש. בפסגות טרייד הפטור מדמי טיפול אינו מוגבל בזמן, אבל החברה רשאית לשנות את תנאי ההטבות.'),
   ('אפשר לשלב עם מבצע אחר?', 'בפסגות טרייד וב-IBI אין כפל מבצעים.')]),
 'en': ('Questions about the offers', [
   ('Does the offer apply if I am already a customer?', 'No. At IBI and Psagot Trade the offer is only for a new customer who completes sign-up through the link, and at RiseUp the discount is for new members. For ONE ZERO the conditions are on the bank\'s promotion page.'),
   ('How much do I need to deposit to get it?', 'At least ₪10,000 at Psagot Trade and at least ₪15,000 at IBI. At ONE ZERO you transfer ₪500 into the account within 90 days and enter the code.'),
   ('When do I get the gift?', 'At Psagot Trade, after 90 days of activity in the account. At IBI the offer requires the account to stay open for at least 90 days. At ONE ZERO a further code for choosing the sign-up benefit is sent once you meet the conditions.'),
   ('What if I close the account early?', 'At Psagot Trade, closing before 90 days have passed means repaying the benefit in full. At IBI the company may charge it back.'),
   ('What happens when the offer period ends?', 'At IBI, after two years with no account fee you pay ₪15 a month, offset by your trading fees. At RiseUp you return to the regular price, ₪44 to ₪55 a month. At Psagot Trade the fee waiver has no time limit, but the company may change the terms of its offers.'),
   ('Can it be combined with another promotion?', 'At Psagot Trade and IBI promotions cannot be combined.')]),
}

TILES = {
 'he': [('onezero.png', 'ONE ZERO', 'עד 1,150 ₪', 'ב-BUYME על פתיחת חשבון', 0), ('psagot.co.il.png', 'פסגות טרייד', '200 ₪', 'מתנה לחשבון המסחר', 1),
        ('ibi.co.il.png', 'IBI טרייד', '300 ₪', 'מתנה לחשבון המסחר', 1), ('riseup.co.il.png', 'RiseUp', 'חודש חינם', 'ואז 50% הנחה לחודשיים', 2)],
 'en': [('onezero.png', 'ONE ZERO', 'Up to ₪1,150', 'in BUYME credit for opening an account', 0), ('psagot.co.il.png', 'Psagot Trade', '₪200', 'gift into the trading account', 1),
        ('ibi.co.il.png', 'IBI Trade', '₪300', 'gift into the trading account', 1), ('riseup.co.il.png', 'RiseUp', 'A free month', 'then 50% off for two months', 2)],
}

def main(lang, up):
    t = T[lang]; x = X[lang]; he = lang == 'he'; b = t['bank']; tr = t['trade']; r = t['riseup']
    mark = lambda v: I['yes'] + '<span class="sr">%s</span>' % ('כן' if he else 'Yes') if v else I['na'] + '<span class="sr">%s</span>' % ('לא' if he else 'No')
    plans = ''.join('<li><h4>%s</h4><p class="plan-price">%s</p><p>%s</p><p class="plan-fit">%s</p></li>' % q for q in PLANS[lang])
    matrix = table('cmp-plans', b['plans_cap'], [b['feature'], 'Zero', 'One', 'One+', 'One Business'],
                   [[row[0] if he else row[1]] + [mark(v) for v in row[2:]] for row in PLAN_ROWS], cls='marks-table')
    money = lambda v: '<b>%s ₪</b>' % v if he else '<b>₪%s</b>' % v
    img = lambda f: '<img class="row-logo" src="%sassets/logos/%s" alt="" width="22" height="22" loading="lazy" decoding="async">' % (up, f)
    oz = [('Zero', ('0 ₪', 'תשלום לפי שימוש'), ('לפי התעריפון', '')), ('One', ('0 ₪', 'בהעברת 5,000 ₪ בחודש, אחרת 49 ₪'), ('0 ₪', '')),
          ('One+', ('0 ₪', 'בהעברת 10,000 ₪ בחודש, אחרת 89 ₪'), ('0 ₪', '')), ('One Business', ('0 ₪', 'בהעברת 5,000 ₪ בחודש, אחרת 49 ₪'), ('0 ₪', ''))]
    if not he:
        oz = [('Zero', ('₪0', 'Pay as you use'), ('Per the fee schedule', '')), ('One', ('₪0', 'With ₪5,000 transferred a month, otherwise ₪49'), ('₪0', '')),
              ('One+', ('₪0', 'With ₪10,000 transferred a month, otherwise ₪89'), ('₪0', '')), ('One Business', ('₪0', 'With ₪5,000 transferred a month, otherwise ₪49'), ('₪0', ''))]
    span = (lambda a, b_: ('%s ₪' % a if a == b_ else '%s עד %s ₪' % (a, b_))) if he else (lambda a, b_: ('₪%s' % a if a == b_ else '₪%s to ₪%s' % (a, b_)))
    track = ('מסלול בסיסי עד מורחב' if he else 'Basic to extended track')
    rows = [[img('onezero.png') + 'ONE ZERO ' + n_, val(*price), val(*cardfee)] for n_, price, cardfee in oz]
    rows += [[(img(q[0]) if q[0] else mono((q[1] if he else q[2])[0])) + (q[1] if he else q[2]), val(span(q[3], q[4]), track if q[3] != q[4] else ''), money(q[5])] for q in BANK_FEES[1:]]
    rows.append([img('pepper.co.il.png') + ('פפר (לאומי)' if he else 'Pepper (Leumi)'), val('0 ₪' if he else '₪0', 'אין עמלות עו״ש בסיסיות' if he else 'No basic account fees'), val('לפי התעריפון' if he else 'Per the fee schedule')])
    fees = table('cmp-bank', b['fees_cap'], b['cols'], rows, cls='fees-table')
    bank = (tldr(x['short'], x['bank_tldr'])
            + '<div class="offer-top">%s<div class="offer-compare"><h2>%s</h2><ul class="plan-cards">%s</ul></div></div><h2 class="offer-h">%s</h2>%s'
              '<h2 class="offer-h">%s</h2>%s<p class="offer-source">%s</p>'
            % (card(b['kind'], b['name'], x['bank_points'], b['steps'], b['terms'], L['bank'], b['cta'], badge('', up, 'onezero.png')),
               b['plans_h'], plans, b['plans_more'], matrix, b['fees_h'], fees, b['src']))

    acc = ACCOUNTS[lang]
    low = '<i class="best">%s</i>' % acc['low']
    trows = [[(img(logo) if logo else mono(short)) + name] + [val(c[0], c[1]) + (low if len(c) > 2 else '') for c in cells] for name, logo, short, cells in acc['rows']]
    trade_table = table('cmp-trading', tr['cap'], acc['cols'], trows, cls='accounts-table')
    p, i = tr['psagot'], tr['ibi']
    trade = (tldr(x['short'], x['trade_tldr'])
             + '<div class="offer-pair">%s%s</div><h2 class="offer-h">%s</h2>%s<p class="offer-source">%s</p>'
             % (card(p['kind'], p['name'], x['psagot_points'], [], x['psagot_terms'], L['psagot'], p['cta'], badge('', up, 'psagot.co.il.png')),
                card(i['kind'], i['name'], x['ibi_points'], [], x['ibi_terms'], L['ibi'], i['cta'], badge('', up, 'ibi.co.il.png')),
                x['trade_h'], trade_table, x['trade_src']))

    phead = [r['crit']] + [(img(PLAT_LOGO[n]) if n in PLAT_LOGO else mono(PLAT_BADGE[n])) + n for n in PLATFORMS]
    rise = (tldr(x['short'], x['rise_tldr'])
            + '<div class="offer-pair">%s</div><h2 class="offer-h">%s</h2>%s<p class="offer-source">%s</p>'
            % (card(r['kind'], r['name'], x['rise_points'], [], r['terms'], L['riseup'], r['cta'], badge('', up, 'riseup.co.il.png')),
               r['h'], table('cmp-riseup', r['cap'], phead, platform_table(lang) + [[rowhead('star', STAND[lang][0])] + ['<span class="plain">%s</span>' % b for a, b in STAND[lang][1]]], offer_cols=(0,)), r['src']))

    plat = platform_table(lang)
    P = dict(
        bank_card=card(b['kind'], b['name'], x['bank_points'], b['steps'], b['terms'], L['bank'], b['cta'], badge('', up, 'onezero.png')),
        plans='<ul class="plan-cards">%s</ul>' % plans, matrix=matrix, fees=fees, bank_src=b['src'],
        psagot_card=card(p['kind'], p['name'], x['psagot_points'], [], x['psagot_terms'], L['psagot'], p['cta'], badge('', up, 'psagot.co.il.png')),
        ibi_card=card(i['kind'], i['name'], x['ibi_points'], [], x['ibi_terms'], L['ibi'], i['cta'], badge('', up, 'ibi.co.il.png')),
        accounts=trade_table, trade_src=x['trade_src'],
        houses=table('cmp-houses', tr['cap'], acc['cols'], trows[:6], cls='accounts-table'),
        facts={n: table('facts-%s' % n, acc['cols'][0], [acc['cols'][0], acc['rows'][k][0]],
                        [[rowhead(ic, col), val(c[0], c[1])] for ic, col, c in zip(['fee', 'il', 'globe', 'deposit', 'plus'], acc['cols'][1:], acc['rows'][k][3])], cls='facts-table')
               for n, k in (('psagot', 0), ('ibi', 1))},
        rise_card=card(r['kind'], r['name'], x['rise_points'], [], r['terms'], L['riseup'], r['cta'], badge('', up, 'riseup.co.il.png')),
        platforms=table('cmp-platforms', r['cap'], phead, plat, offer_cols=(0,)), rise_src=r['src'],
        rise_facts=table('facts-riseup', r['cap'], [r['crit'], 'RiseUp'], [[q[0], q[1]] for q in plat], cls='facts-table'),
    )
    icons = [I['bank'], I['chart'], I['flow']]
    tabs = ''.join('<button type="button" role="tab" id="ot-%d" aria-controls="op-%d" aria-selected="%s" data-tab-hash="%s"%s>%s%s</button>'
                   % (n, n, 'true' if n == 0 else 'false', HASHES[n], '' if n == 0 else ' tabindex="-1"', icons[n], t['tabs'][n]) for n in range(3))
    panels = ''.join('<div class="offer-panel" role="tabpanel" id="op-%d" aria-labelledby="ot-%d" tabindex="0"%s>%s</div>' % (n, n, '' if n == 0 else ' hidden', body)
                     for n, body in enumerate([bank, trade, rise]))
    # Sources and the affiliate note move to the foot of the page, beside the site's own disclaimer.
    srcs = re.findall(r'<p class="offer-source">(.*?)</p>', panels, flags=re.S)
    panels = re.sub(r'<p class="offer-source">.*?</p>', '', panels, flags=re.S)
    tiles = '<ul class="offer-tiles">%s</ul>' % ''.join(
        '<li><button type="button" data-tab-target="ot-%d"><img src="%sassets/logos/%s" alt="" width="44" height="44" decoding="async"><span class="tile-name">%s</span><b>%s</b><span class="tile-sub">%s</span></button></li>'
        % (tab, up, logo, name, big, sub) for logo, name, big, sub, tab in TILES[lang])
    meta = '<p class="offer-meta"><span>%s</span><span>%s</span></p>' % META[lang]
    faq = related(lang, '')
    notes = '<section class="offers-notes"><div class="wrap"><p>%s</p>%s</div></section>' % (t['note'], ''.join('<p>%s</p>' % q for q in srcs))
    return ('<main id="main">\n  <div class="page-head offers-head">\n    <div class="wrap">\n      <h1>%s</h1>\n      <p class="lead">%s</p>\n      %s\n      %s\n    </div>\n  </div>\n'
            '  <section class="offers">\n    <div class="wrap">\n      <div class="tabs offer-tabs" role="tablist" aria-label="%s">%s</div>\n      %s\n    </div>\n  </section>\n  %s\n  %s\n</main>'
            % (t['h1'], t['lead'], meta, tiles, t['tabs_label'], tabs, panels, faq, notes)), P


# ---------- topic pages ----------
# file: (h1, title, lead/description, intro paragraph or '', short label for the links list)
TOPICS = {
 'he': {
  'bank-fees.html': ('השוואת עמלות בנקים', 'השוואת עמלות בנקים: מחיר חודשי ודמי כרטיס בעשרה בנקים',
     'כמה עולה חשבון עו״ש בכל בנק: מחיר המסלול החודשי ודמי כרטיס האשראי בעשרה בנקים, לצד ארבעת המסלולים של ONE ZERO.',
     'מסלול עו״ש בבנקים עולה 8.5 עד 30 ₪ בחודש, ודמי כרטיס האשראי 14.9 עד 19.8 ₪ בחודש. ב-ONE ZERO אין מסלולי עמלות: במסלול One החשבון חינם בהעברת 5,000 ₪ בחודש.', 'עמלות בנקים'),
  'trading-accounts.html': ('השוואת חשבונות מסחר', 'השוואת חשבונות מסחר: עמלות בעשרה בתי השקעות ובנקים',
     'עמלות קנייה ומכירה, דמי טיפול והפקדה ראשונית בעשרה חשבונות מסחר: שישה בתי השקעות וברוקרים, וארבעה בנקים.',
     'בבתי ההשקעות עמלת הקנייה והמכירה בישראל היא 0.07% עד 0.08%, ובבנקים תעריף הספר הוא 0.4% עד 0.52%. בארה״ב בתי ההשקעות גובים סנט למניה, עם מינימום של 2.5 עד 7.5 דולר לפעולה.', 'חשבונות מסחר'),
  'cashflow-apps.html': ('אפליקציות לניהול תזרים: השוואה', 'אפליקציות לניהול תזרים ותקציב: השוואת חמש פלטפורמות',
     'מחיר, חיבור לבנקים, פנסיה, ביטוחים וליווי אישי בחמש פלטפורמות: RiseUp, Shavve, Moneytor, FamilyBiz ו-MyFinanda.', '', 'אפליקציות תזרים'),
  'one-zero.html': ('ONE ZERO: מסלולים, עמלות והטבת הצטרפות', 'ONE ZERO: מסלולים, עמלות והטבת הצטרפות',
     'ארבעת המסלולים של הבנק הדיגיטלי, מה כלול בכל אחד, וכמה מקבלים בפתיחת חשבון.', '', 'ONE ZERO'),
  'psagot-trade.html': ('פסגות טרייד: עמלות, דמי טיפול והטבת הצטרפות', 'פסגות טרייד: עמלות, דמי טיפול והטבת הצטרפות',
     'קנייה ומכירה בישראל ב-0.07%, בלי דמי טיפול, ו-200 ₪ מתנה למצטרפים דרך הקישור.', '', 'פסגות טרייד'),
  'ibi-trade.html': ('IBI טרייד: עמלות, דמי טיפול והטבת הצטרפות', 'IBI טרייד: עמלות, דמי טיפול והטבת הצטרפות',
     'קנייה ומכירה בישראל ב-0.08%, שנתיים בלי דמי טיפול, ו-300 ₪ מתנה ללקוחות חדשים.', '', 'IBI טרייד'),
  'riseup.html': ('RiseUp: מחיר, פיצ׳רים והטבת הצטרפות', 'RiseUp: מחיר, פיצ׳רים והטבת הצטרפות',
     'מעקב תזרים בוואטסאפ ובאפליקציה, עם ליווי של מומחי תזרים. חודש ראשון חינם ו-50% הנחה על החודשיים שאחריו.', '', 'RiseUp'),
 },
 'en': {
  'bank-fees.html': ('Israeli bank fees compared', 'Israeli bank fees compared: monthly price and card fee',
     'What a current account costs at each bank: the monthly track price and the credit card fee at ten banks, next to the four ONE ZERO plans.',
     'A current-account track at the banks costs ₪8.5 to ₪30 a month, and the credit card fee is ₪14.9 to ₪19.8 a month. ONE ZERO has no fee tracks: on the One plan the account is free with ₪5,000 transferred a month.', 'Bank fees'),
  'trading-accounts.html': ('Israeli trading accounts compared', 'Israeli trading accounts compared: brokers and banks',
     'Trading fees, account fees and the first deposit at ten trading accounts: six investment houses and brokers, and four banks.',
     'At the investment houses, buying and selling in Israel costs 0.07% to 0.08%, and at the banks the list price is 0.4% to 0.52%. In the US the investment houses charge one cent a share, with a minimum of 2.5 to 7.5 USD per trade.', 'Trading accounts'),
  'cashflow-apps.html': ('Cash-flow apps compared', 'Cash-flow and budgeting apps in Israel, compared',
     'Price, bank connection, pension, insurance and personal guidance at five platforms: RiseUp, Shavve, Moneytor, FamilyBiz and MyFinanda.', '', 'Cash-flow apps'),
  'one-zero.html': ('ONE ZERO: plans, fees and the sign-up offer', 'ONE ZERO: plans, fees and the sign-up offer',
     'The four plans of the digital bank, what each one includes, and what you get for opening an account.', '', 'ONE ZERO'),
  'psagot-trade.html': ('Psagot Trade: fees and the sign-up offer', 'Psagot Trade: trading fees, account fee and the sign-up offer',
     'Buying and selling in Israel at 0.07%, no account fee, and a ₪200 gift when you join through the link.', '', 'Psagot Trade'),
  'ibi-trade.html': ('IBI Trade: fees and the sign-up offer', 'IBI Trade: trading fees, account fee and the sign-up offer',
     'Buying and selling in Israel at 0.08%, two years with no account fee, and a ₪300 gift for new customers.', '', 'IBI Trade'),
  'riseup.html': ('RiseUp: price, features and the sign-up offer', 'RiseUp: price, features and the sign-up offer',
     'Cash-flow tracking on WhatsApp and in the app, with cash-flow experts to talk to. First month free, then 50% off the two months after it.', '', 'RiseUp'),
 },
}
W = {
 'he': dict(crumbs='פירורי לחם', more='עוד השוואות', all='כל ההטבות', glance='בקצרה', offer='הטבת ההצטרפות', offers='הטבות הצטרפות', plans='ארבעת המסלולים',
            houses='מול בתי ההשקעות האחרים', full_trade='להשוואה המלאה, כולל הבנקים', full_bank='להשוואת העמלות מול עשרה בנקים', full_flow='להשוואה מול ארבע פלטפורמות אחרות'),
 'en': dict(crumbs='Breadcrumbs', more='More comparisons', all='All offers', glance='At a glance', offer='The sign-up offer', offers='Sign-up offers', plans='The four plans',
            houses='Next to the other investment houses', full_trade='The full comparison, banks included', full_bank='Compare the fees with ten banks', full_flow='Compare with four other platforms'),
}

def related(lang, current):
    """Links between the offers page and its topic pages, so each is one click from the others."""
    w = W[lang]
    items = [('benefits.html', w['all'])] + [(f, v[4]) for f, v in TOPICS[lang].items()]
    return ('<nav class="topic-links" aria-labelledby="more-h"><div class="wrap"><h2 id="more-h">%s</h2><ul>%s</ul></div></nav>'
            % (w['more'], ''.join('<li><a href="%s">%s</a></li>' % q for q in items if q[0] != current)))

def topic_body(lang, file, P):
    w, t = W[lang], T[lang]
    h = lambda text: '<h2 class="offer-h">%s</h2>' % text
    go = lambda href, text: '<p class="topic-more"><a href="%s">%s</a></p>' % (href, text)
    if file == 'bank-fees.html':
        return h(t['bank']['fees_cap']) + P['fees'] + h(t['bank']['plans_h']) + P['plans'] + h(t['bank']['plans_more']) + P['matrix'] + h(w['offer']) + '<div class="offer-pair">%s</div>' % P['bank_card'], [P['bank_src']]
    if file == 'trading-accounts.html':
        return h(X[lang]['trade_h']) + P['accounts'] + h(w['offers']) + '<div class="offer-pair">%s%s</div>' % (P['psagot_card'], P['ibi_card']), [P['trade_src']]
    if file == 'cashflow-apps.html':
        return h(t['riseup']['h']) + P['platforms'] + h(w['offer']) + '<div class="offer-pair">%s</div>' % P['rise_card'], [P['rise_src']]
    if file == 'one-zero.html':
        return ('<div class="offer-pair">%s</div>' % P['bank_card'] + h(w['plans']) + P['plans'] + h(t['bank']['plans_more']) + P['matrix'] + go('bank-fees.html', w['full_bank'])), [P['bank_src']]
    if file in ('psagot-trade.html', 'ibi-trade.html'):
        n = file.split('-')[0]
        return ('<div class="offer-pair">%s</div>' % P[n + '_card'] + h(w['glance']) + P['facts'][n] + h(w['houses']) + P['houses'] + go('trading-accounts.html', w['full_trade'])), [P['trade_src']]
    return ('<div class="offer-pair">%s</div>' % P['rise_card'] + h(w['glance']) + P['rise_facts'] + go('cashflow-apps.html', w['full_flow'])), [P['rise_src']]

def topic_main(lang, file, P):
    h1, _title, lead, intro, label = TOPICS[lang][file]
    w, t = W[lang], T[lang]
    body, srcs = topic_body(lang, file, P)
    crumbs = '<nav class="crumbs" aria-label="%s"><a href="benefits.html">%s</a><span aria-hidden="true">/</span><span aria-current="page">%s</span></nav>' % (w['crumbs'], t['nav'], label)
    notes = '<section class="offers-notes"><div class="wrap"><p>%s</p>%s</div></section>' % (t['note'], ''.join('<p>%s</p>' % q for q in srcs))
    return ('<main id="main">\n  <div class="page-head offers-head topic-head">\n    <div class="wrap">\n      %s\n      <h1>%s</h1>\n      <p class="lead">%s</p>\n      <p class="offer-meta"><span>%s</span><span>%s</span></p>\n    </div>\n  </div>\n'
            '  <section class="offers topic">\n    <div class="wrap">\n      %s%s\n    </div>\n  </section>\n  %s\n  %s\n</main>'
            % (crumbs, h1, lead, META[lang][0], META[lang][1], '<p class="topic-intro">%s</p>' % intro if intro else '', body, related(lang, file), notes))

def write_page(lang, d, file, title, desc, main_html, crumb=None):
    """One page: the head and chrome of features.html around `main_html`, with its own title, links and structured data."""
    s = open(d + 'features.html', encoding='utf-8').read()
    s = re.sub(r'<title>.*?</title>', lambda m: '<title>%s</title>' % title, s, count=1)
    for prop in ['<meta name="description" content="', '<meta property="og:description" content="']:
        s = re.sub(re.escape(prop) + r'[^"]*', lambda m: prop + html.escape(desc, quote=True), s, count=1)
    s = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + title, s, count=1)
    for a in ['<link rel="canonical" href="%s%sfeatures.html">' % (ORIGIN, d), 'hreflang="he" href="%sfeatures.html">' % ORIGIN, 'hreflang="en" href="%sen/features.html">' % ORIGIN,
              'hreflang="x-default" href="%sfeatures.html">' % ORIGIN, '<meta property="og:url" content="%s%sfeatures.html">' % (ORIGIN, d)]:
        assert a in s, a
        s = s.replace(a, a.replace('features.html', file))
    s = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', '', s, flags=re.S)
    i, j = s.index('<main id="main">'), s.index('</main>') + len('</main>')
    s = s[:i] + main_html + s[j:]
    s = re.sub(r'(data-lang="(?:he|en)" href="[^"]*?)features\.html', lambda m: m.group(1) + file, s)
    # The top bar marks the offers section as the current one, not "Features".
    k = s.index('</header>')
    bar = s[:k].replace('<summary aria-current="page">', '<summary>')
    assert bar.count('<li><a href="benefits.html">') == 1, 'offers link in the top bar'
    s = bar.replace('<li><a href="benefits.html">', '<li><a href="benefits.html" aria-current="%s">' % ('page' if file == 'benefits.html' else 'true')) + s[k:]
    url = ORIGIN + d + file
    ld = [{'@context': 'https://schema.org', '@type': 'WebPage', 'inLanguage': lang, 'url': url, 'name': title.replace(' · Penny', ''), 'description': desc,
           'isPartOf': {'@type': 'WebSite', 'name': 'Penny', 'url': ORIGIN + d}}]
    if crumb:
        ld.append({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': T[lang]['nav'], 'item': ORIGIN + d + 'benefits.html'},
            {'@type': 'ListItem', 'position': 2, 'name': crumb, 'item': url}]})
    s = s.replace('</body>', '<script type="application/ld+json">%s</script>\n</body>' % json.dumps(ld, ensure_ascii=False).replace('<', '\\u003c'))
    open(d + file, 'w', encoding='utf-8', newline='\n').write(s)
    body = s[s.index('<main id="main">'):s.index('</main>')]
    assert 'Penny' not in body, 'product name leaked into the content of ' + d + file

for lang, d, up in [('he', '', ''), ('en', 'en/', '../')]:
    t = T[lang]
    page, P = main(lang, up)
    write_page(lang, d, 'benefits.html', t['title'], t['desc'], page)
    for file, (h1, title, lead, intro, label) in TOPICS[lang].items():
        assert len(lead) <= 165, (file, len(lead))
        write_page(lang, d, file, title + ' · Penny', lead, topic_main(lang, file, P), crumb=label)

# The sitemap lists every topic page once, in both languages (the same entry shape build-pages.mjs writes).
m = open('sitemap.xml', encoding='utf-8').read()
for file in TOPICS['he']:
    for d in ('', 'en/'):
        loc = ORIGIN + d + file
        if '<loc>%s</loc>' % loc in m: continue
        m = m.replace('</urlset>', '  <url>\n    <loc>%s</loc>\n    <xhtml:link rel="alternate" hreflang="he" href="%s%s"/>\n    <xhtml:link rel="alternate" hreflang="en" href="%sen/%s"/>\n  </url>\n</urlset>' % (loc, ORIGIN, file, ORIGIN, file))
open('sitemap.xml', 'w', encoding='utf-8', newline='\n').write(m)
print('ok: offers page and %d topic pages, in 2 languages' % len(TOPICS['he']))
