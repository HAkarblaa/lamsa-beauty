let savedSearches = [];
let guestFavorites = null;
let searchToRestore = '';

async function loadSyncedLists() {
  if (previewAsManager) return;
  guestFavorites ??= [...state.favorites];
  savedSearches = [];
  state.favorites = state.profile ? [] : [...guestFavorites];
  if (accountReview?.status !== 'approved') return;
  const [favorites,searches] = await Promise.all([
    cloud.from('lamsa_favorites').select('product_id'),cloud.from('lamsa_saved_searches').select('term')
  ]);
  state.favorites = cloudResult(favorites).map(row => row.product_id);
  savedSearches = cloudResult(searches).map(row => row.term);
}

async function toggleSyncedFavorite(id) {
  const remove = state.favorites.includes(id);
  if (accountReview?.status === 'approved') {
    const table = cloud.from('lamsa_favorites');
    const result = await (remove ? table.delete().eq('product_id',id) :
      table.upsert({product_id:id},{onConflict:'user_id,product_id',ignoreDuplicates:true}));
    cloudResult(result);
  } else if (state.profile) throw new Error('المفضلة تتفعّل بعد موافقة الإدارة.');
  state.favorites = remove ? state.favorites.filter(p => p !== id) : [...state.favorites,id];
  if (!state.profile) guestFavorites = [...state.favorites];
}

function savedSearchPage() {
  if (accountReview?.status !== 'approved') return '<p>البحث المحفوظ متاح للحسابات الموافق عليها.</p><a href="#account">حسابي</a>';
  return '<h1>عمليات البحث المحفوظة</h1>' + (savedSearches.map(term => '<div class="panel row"><button class="secondary" data-open-search="' +
    escape(term) + '">' + escape(term) + '</button><button class="secondary" data-remove-search="' + escape(term) +
    '">حذف</button></div>').join('') || '<p>ماكو بحث محفوظ.</p>');
}

async function saveSearch(term, remove = false) {
  if (accountReview?.status !== 'approved') throw new Error('البحث المحفوظ يحتاج حساب موافق عليه.');
  const table = cloud.from('lamsa_saved_searches');
  cloudResult(await (remove ? table.delete().eq('term',term) :
    table.upsert({term},{onConflict:'user_id,term',ignoreDuplicates:true})));
  savedSearches = remove ? savedSearches.filter(value => value !== term) : [...new Set([...savedSearches,term])];
}
