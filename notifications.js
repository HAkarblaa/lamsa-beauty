let inbox = [];
async function loadInbox() {
  inbox = state.profile ? cloudResult(await cloud.from('lamsa_notifications').select('title,body,created_at')
    .order('created_at',{ascending:false}).limit(50)) : [];
}
function inboxPage() {
  const composer = previewAsManager ? '<form class="panel" id="send-notice"><h2>إشعار عام للزبائن</h2>' +
    '<label>العنوان<input name="title" maxlength="100" required></label>' +
    '<label>النص<textarea name="body" maxlength="500" required></textarea></label><button>إرسال الإشعار</button></form>' : '';
  return '<h1>الإشعارات</h1>' + composer + (inbox.map(note =>
    '<article class="panel"><h2>' + escape(note.title) + '</h2><p>' + escape(note.body) + '</p><time>' +
    escape(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baghdad'}).format(new Date(note.created_at))) +
    '</time></article>').join('') || '<p>ماكو إشعارات حالياً.</p>');
}
async function sendStoreNotice(data) {
  cloudResult(await cloud.from('lamsa_notifications').insert({title:data.get('title').trim(),body:data.get('body').trim()}));
  await loadInbox();
}
