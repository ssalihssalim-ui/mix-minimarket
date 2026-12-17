// ==================== POS.JS - E-SOLUTION (VERSION COMPLÈTE UI RÉFÉRENCE + LOGIQUE V9) ====================
// ✅ Interface 100% fidèle à la maquette 1536x1024 (Mini-Market & Coffee)
// ✅ Toutes les fonctionnalités existantes conservées :
//    Multi-paniers, transaction Firestore stock, commandes tables, crédits, fidélité, vocale, Gemini...
// ✅ Images réelles des produits avec fallback automatique

var posCart = [];
var posStep = 1;
var posCategoriesList = [];
var posProductsList = [];
var posSelectedCategory = 'all';
var posCurrentClient = null;
var posCurrentTable = '';
var posPaymentMethod = 'espece';
var posAmountGiven = 0;
var posDiscountMAD = 0;
var posAllClients = [];
var posFilteredClients = [];
var posCurrentProductId = null;
var posSearchQuery = '';
var posToolsVisible = (window.innerWidth >= 1024);

var productNameIndex = {};
var productIndexBuilt = false;
var factureCounter = parseInt(localStorage.getItem('factureCounter')) || 0;
var fideliteSettingsCache = null;

var posCommandesTables = [];
var posCommandesTablesCount = 0;
var posCommandesEnLigneCount = 0;
var posCommandesFilterText = '';
var posCommandesSortField = 'createdAt';
var posCommandesSortOrder = 'desc';

var posEpicesList = ['Normal', 'Moins épicé', 'Très épicé', 'Sans épice'];
var posSelList = ['Normal', 'Moins de sel', 'Sans sel'];
var posCurrentProductIngredients = [];
var allStockData = [];

var posIsRendering = false;
var posLastRenderTime = 0;
var isFinalizing = false;

var posProductOffset = 0;
var posProductBatchSize = 30;
var posHasMoreProducts = false;

var clientCreditsCache = {};
var clientSearchTimeout = null;

if (typeof window.posSearchCache === 'undefined') {
    window.posSearchCache = {};
}
var posSearchCache = window.posSearchCache;

var posViewMode = 'categories';
var posSelectedCategoryForView = null;

var posMultiCarts = {};
var posCurrentCartId = 'panier1';
var posMultiCartCounter = 1;
var posMultiPaniersData = {};
var MAX_PANIERS = 5;

// 🔥 Données de démonstration pour correspondre EXACTEMENT à l'image (si aucun produit Firestore n'est chargé)
var DEMO_PRODUCTS = [
    { id:'demo-coca', nom:'COCA COLA 33CL', prixVente:6, prixPromo:0, prixAchat:3, stock:50, categorie:'Boissons', imageBase64:'https://images.unsplash.com/photo-1554866585-cd94860890b7?w=300&q=80' },
    { id:'demo-ifrane', nom:'IFRANE 1.5L', prixVente:5, prixPromo:0, prixAchat:2, stock:80, categorie:'Boissons', imageBase64:'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=300&q=80' },
    { id:'demo-jus', nom:'JUS D\'ORANGE', prixVente:8, prixPromo:0, prixAchat:4, stock:40, categorie:'Boissons', imageBase64:'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=300&q=80' },
    { id:'demo-nescafe', nom:'NESCAFÉ CLASSIC', prixVente:25, prixPromo:0, prixAchat:18, stock:30, categorie:'Épicerie', imageBase64:'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&q=80' },
    { id:'demo-lays', nom:'CHIPS LAY\'S', prixVente:8, prixPromo:0, prixAchat:5, stock:60, categorie:'Épicerie', imageBase64:'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=300&q=80' },
    { id:'demo-bimo', nom:'BISCUITS BIMO', prixVente:7, prixPromo:0, prixAchat:4, stock:55, categorie:'Épicerie', imageBase64:'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=300&q=80' },
    { id:'demo-bueno', nom:'KINDER BUENO', prixVente:9, prixPromo:0, prixAchat:6, stock:45, categorie:'Épicerie', imageBase64:'https://images.unsplash.com/photo-1621939514649-280e2ee25f60?w=300&q=80' },
    { id:'demo-oreo', nom:'OREO', prixVente:4, prixPromo:0, prixAchat:2, stock:70, categorie:'Épicerie', imageBase64:'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=300&q=80' },
    { id:'demo-lait', nom:'LAIT JAOUDA', prixVente:12, prixPromo:0, prixAchat:8, stock:35, categorie:'Épicerie', imageBase64:'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=300&q=80' },
    { id:'demo-yaourt', nom:'YAOURT DANONE', prixVente:3, prixPromo:0, prixAchat:1.5, stock:90, categorie:'Épicerie', imageBase64:'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=300&q=80' },
    { id:'demo-croissant', nom:'CROISSANT', prixVente:10, prixPromo:0, prixAchat:5, stock:25, categorie:'Épicerie', imageBase64:'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=300&q=80' },
    { id:'demo-sandwich', nom:'SANDWICH MIXTE', prixVente:15, prixPromo:0, prixAchat:8, stock:20, categorie:'Épicerie', imageBase64:'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=300&q=80' }
];

// ==================== UTILITAIRES ====================
function escapeHtml(str) { if(!str) return ''; return String(str).replace(/[&<>]/g,function(m){ if(m==='&') return '&amp;'; if(m==='<') return '&lt;'; if(m==='>') return '&gt;'; return m; }); }
function toDate(val) { if(!val) return null; if(val.toDate) return val.toDate(); if(val.seconds) return new Date(val.seconds*1000); if(typeof val==='string') return new Date(val); if(val instanceof Date) return val; return null; }
function isOnPOSPage(){ var pt=document.getElementById('pageTitle')?.textContent||''; return pt==='POS'||pt==='Dashboard'; }
function setStaticBackButtonVisibility(visible) { var btn = document.getElementById('posStaticBackButton'); if (btn) btn.style.display = visible ? 'block' : 'none'; }

function buildProductIndex() { if(productIndexBuilt) return; productNameIndex={}; posProductsList.forEach(function(p){ if(!p.nom) return; p.nom.toLowerCase().split(' ').forEach(function(w){ if(w.length<2) return; if(!productNameIndex[w]) productNameIndex[w]=[]; productNameIndex[w].push(p); }); }); productIndexBuilt=true; }
function fastSearch(query) { if(!query) return posProductsList; buildProductIndex(); var words=query.toLowerCase().split(' '),results=[],seen={}; words.forEach(function(w){ if(w.length<2) return; (productNameIndex[w]||[]).forEach(function(p){ if(!seen[p.id]){ seen[p.id]=true; results.push(p); } }); }); if(results.length===0) return posProductsList.filter(function(p){ return (p.nom||'').toLowerCase().indexOf(query)!==-1||(p.categorie||'').toLowerCase().indexOf(query)!==-1||(p.description||'').toLowerCase().indexOf(query)!==-1; }); return results; }
function posEnrichirItemsAvecPrixAchat(items){ return items.map(function(item){ var produit=posProductsList.find(function(p){ return p.id===item.id; }); var prixAchat=(produit&&produit.prixAchat!=null)?produit.prixAchat:(item.prixAchat||0); return Object.assign({},item,{prixAchat:prixAchat}); }); }

// ==================== MULTI-PANIERS ====================
function posSauvegarderDonneesPanier(cartId) {
    posMultiPaniersData[cartId] = {
        client: posCurrentClient ? { id: posCurrentClient.id, name: posCurrentClient.name, ca: posCurrentClient.ca || 0, profit: posCurrentClient.profit || 0 } : null,
        table: posCurrentTable || '',
        paymentMethod: posPaymentMethod || 'espece',
        discountMAD: posDiscountMAD || 0,
        amountGiven: posAmountGiven || 0,
        step: posStep || 1
    };
}
function posRestaurerDonneesPanier(cartId) {
    if (posMultiPaniersData[cartId]) {
        var data = posMultiPaniersData[cartId];
        posCurrentClient = data.client || null;
        posCurrentTable = data.table || '';
        posPaymentMethod = data.paymentMethod || 'espece';
        posDiscountMAD = data.discountMAD || 0;
        posAmountGiven = data.amountGiven || 0;
        posStep = data.step || 1;
        return true;
    }
    posCurrentClient = null; posCurrentTable = ''; posPaymentMethod = 'espece';
    posDiscountMAD = 0; posAmountGiven = 0; posStep = 1;
    return false;
}
function posChargerToutesDonneesPaniers() {
    try {
        var allData = localStorage.getItem('posMultiPaniersData');
        if (allData) { posMultiPaniersData = JSON.parse(allData); }
        else { posMultiPaniersData = { 'panier1': { client: null, table: '', paymentMethod: 'espece', discountMAD: 0, amountGiven: 0, step: 1 } }; }
    } catch(e) {
        posMultiPaniersData = { 'panier1': { client: null, table: '', paymentMethod: 'espece', discountMAD: 0, amountGiven: 0, step: 1 } };
    }
}
function posLoadMultiCarts() {
    try {
        var saved = localStorage.getItem('posMultiCarts');
        if (saved) {
            var data = JSON.parse(saved);
            posMultiCarts = data.carts || {};
            posCurrentCartId = data.currentId || 'panier1';
            posMultiCartCounter = data.counter || 1;
            if (!posMultiCarts[posCurrentCartId]) {
                var keys = Object.keys(posMultiCarts);
                posCurrentCartId = keys.length > 0 ? keys[0] : 'panier1';
                if (!posMultiCarts['panier1']) posMultiCarts['panier1'] = [];
            }
            posChargerToutesDonneesPaniers();
            posCart = posMultiCarts[posCurrentCartId] || [];
            window.posCart = posCart;
            posRestaurerDonneesPanier(posCurrentCartId);
            return true;
        }
    } catch(e) { console.warn('⚠️ Erreur chargement multi-paniers:', e); }
    posMultiCarts = { 'panier1': [] };
    posCurrentCartId = 'panier1';
    posMultiCartCounter = 1;
    posCart = [];
    window.posCart = posCart;
    posMultiPaniersData = { 'panier1': { client: null, table: '', paymentMethod: 'espece', discountMAD: 0, amountGiven: 0, step: 1 } };
    return false;
}
function posSaveMultiCarts() {
    if (posCurrentCartId && posMultiCarts[posCurrentCartId] !== undefined) {
        posMultiCarts[posCurrentCartId] = posCart.slice();
        posSauvegarderDonneesPanier(posCurrentCartId);
    }
    try {
        localStorage.setItem('posMultiCarts', JSON.stringify({ carts: posMultiCarts, currentId: posCurrentCartId, counter: posMultiCartCounter }));
        localStorage.setItem('posMultiPaniersData', JSON.stringify(posMultiPaniersData));
    } catch(e) {}
}
function posReorganiserNumerosPaniers() {
    var cartKeys = Object.keys(posMultiCarts);
    if (cartKeys.length === 0) {
        posMultiCarts = { 'panier1': [] };
        posMultiPaniersData = { 'panier1': { client: null, table: '', paymentMethod: 'espece', discountMAD: 0, amountGiven: 0, step: 1 } };
        posCurrentCartId = 'panier1'; posSaveMultiCarts(); return;
    }
    cartKeys.sort(function(a, b) { return parseInt(a.replace('panier','')) - parseInt(b.replace('panier','')); });
    var newCarts = {}, newData = {}, targetIndex = 1;
    for (var i = 0; i < cartKeys.length; i++) {
        var oldKey = cartKeys[i], newKey = 'panier' + targetIndex;
        newCarts[newKey] = posMultiCarts[oldKey] || [];
        if (posMultiPaniersData[oldKey]) newData[newKey] = posMultiPaniersData[oldKey];
        if (posCurrentCartId === oldKey) posCurrentCartId = newKey;
        targetIndex++;
    }
    posMultiCarts = newCarts; posMultiPaniersData = newData;
    posMultiCartCounter = targetIndex - 1;
    posSaveMultiCarts();
}
function posCreateNewCart() {
    posMultiCarts[posCurrentCartId] = posCart.slice();
    posSauvegarderDonneesPanier(posCurrentCartId);
    var cartCount = Object.keys(posMultiCarts).length;
    if (cartCount >= MAX_PANIERS) { alert('⚠️ Vous avez atteint la limite de ' + MAX_PANIERS + ' paniers maximum.'); return null; }
    var usedNumbers = [], cartKeys = Object.keys(posMultiCarts);
    for (var k = 0; k < cartKeys.length; k++) { var num = parseInt(cartKeys[k].replace('panier', '')); if (!isNaN(num)) usedNumbers.push(num); }
    var availableNumber = 1;
    while (usedNumbers.includes(availableNumber) && availableNumber <= MAX_PANIERS) { availableNumber++; }
    if (availableNumber > MAX_PANIERS) { alert('⚠️ Tous les numéros de paniers sont utilisés.'); return null; }
    var newCartId = 'panier' + availableNumber;
    posMultiCarts[newCartId] = [];
    posMultiPaniersData[newCartId] = { client: null, table: '', paymentMethod: 'espece', discountMAD: 0, amountGiven: 0, step: 1 };
    posCurrentCartId = newCartId;
    posCart = []; window.posCart = posCart;
    posCurrentClient = null; posCurrentTable = ''; posPaymentMethod = 'espece';
    posDiscountMAD = 0; posAmountGiven = 0; posStep = 1;
    posSaveMultiCarts();
    if (isOnPOSPage()) renderPOS();
    return newCartId;
}
function posSwitchToCart(cartId) {
    if (!posMultiCarts[cartId]) return;
    posMultiCarts[posCurrentCartId] = posCart.slice();
    posSauvegarderDonneesPanier(posCurrentCartId);
    posCurrentCartId = cartId;
    posCart = posMultiCarts[cartId] || [];
    window.posCart = posCart;
    posRestaurerDonneesPanier(cartId);
    posSaveMultiCarts();
    if (isOnPOSPage()) {
        var c = document.getElementById('dynamicContent');
        if (c) buildFullPOS(c);
        setTimeout(function() {
            if (posCurrentClient && posCurrentClient.name) { var ci = document.getElementById('posClientSearchInput'); if (ci) ci.value = posCurrentClient.name; }
            if (posCurrentTable) { var ti = document.getElementById('posTableNum'); if (ti) ti.value = posCurrentTable; }
            if (posAmountGiven > 0) { var ai = document.getElementById('posAmountGiven'); if (ai) ai.value = posAmountGiven.toFixed(2); }
            if (posCurrentClient && posCurrentClient.id) updateClientCreditDisplay(posCurrentClient.id);
            updatePaymentButtons();
            if (posStep === 2) posCalculateChange();
        }, 300);
    }
}
function posDeleteCart(cartId) {
    if (cartId === 'panier1' && Object.keys(posMultiCarts).length === 1) { alert('❌ Impossible de supprimer le dernier panier.'); return; }
    if (!posMultiCarts[cartId]) return;
    if (posCurrentCartId) { posMultiCarts[posCurrentCartId] = posCart.slice(); posSauvegarderDonneesPanier(posCurrentCartId); }
    delete posMultiCarts[cartId]; delete posMultiPaniersData[cartId];
    if (posCurrentCartId === cartId) {
        var keys = Object.keys(posMultiCarts);
        posCurrentCartId = keys.length > 0 ? keys[0] : 'panier1';
        posCart = posMultiCarts[posCurrentCartId] || [];
        window.posCart = posCart;
        posRestaurerDonneesPanier(posCurrentCartId);
    }
    posReorganiserNumerosPaniers();
    posSaveMultiCarts();
    if (isOnPOSPage()) {
        var c = document.getElementById('dynamicContent');
        if (c) buildFullPOS(c);
    }
}
function posResetAllCarts() {
    if (!confirm('⚠️ Vider TOUS les paniers ? Cette action est irréversible.')) return;
    posMultiCarts = { 'panier1': [] };
    posMultiPaniersData = { 'panier1': { client: null, table: '', paymentMethod: 'espece', discountMAD: 0, amountGiven: 0, step: 1 } };
    posCurrentCartId = 'panier1'; posMultiCartCounter = 1;
    posCart = []; window.posCart = posCart;
    posCurrentClient = null; posCurrentTable = ''; posPaymentMethod = 'espece';
    posDiscountMAD = 0; posAmountGiven = 0; posStep = 1;
    posSaveMultiCarts();
    if (isOnPOSPage()) renderPOS();
}
function posGetTotalAllCarts() {
    var total = 0;
    for (var id in posMultiCarts) {
        if (posMultiCarts.hasOwnProperty(id)) {
            var items = posMultiCarts[id] || [];
            for (var i = 0; i < items.length; i++) total += (items[i].prixUnitaire || 0) * (items[i].quantite || 0);
        }
    }
    return total;
}

// ==================== CLIENT / CRÉDITS / FIDÉLITÉ (inchangé) ====================
async function forceUpdateClient(clientId, total, profitTotal) {
    try {
        if (!clientId || typeof db === 'undefined') return false;
        const docRef = db.collection('clients').doc(clientId);
        const doc = await docRef.get();
        if (!doc.exists) return false;
        const data = doc.data();
        const nouveauCA = (data.ca || 0) + total;
        const nouveauProfit = (data.profit || 0) + profitTotal;
        await docRef.update({ ca: nouveauCA, profit: nouveauProfit, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        const updatedData = { ...data, ca: nouveauCA, profit: nouveauProfit, updatedAt: new Date() };
        if (typeof CacheDB !== 'undefined') await CacheDB.set('clients', clientId, updatedData);
        const clientIndex = posAllClients.findIndex(c => c.id === clientId);
        if (clientIndex !== -1) { posAllClients[clientIndex].ca = nouveauCA; posAllClients[clientIndex].profit = nouveauProfit; }
        if (posCurrentClient && posCurrentClient.id === clientId) { posCurrentClient.ca = nouveauCA; posCurrentClient.profit = nouveauProfit; }
        return true;
    } catch(e) { console.error('❌ forceUpdateClient:', e); return false; }
}

async function loadClientCredits(clientId) {
    if (!clientId) return 0;
    if (clientCreditsCache[clientId] !== undefined) return clientCreditsCache[clientId];
    var total = 0;
    try {
        var ventesSnap = await db.collection('ventes').where('clientId', '==', clientId).get();
        ventesSnap.forEach(function(doc) {
            var d = doc.data();
            var statut = d.statutPaiement || (d.paid ? 'payé' : 'crédit');
            var remaining = (d.remainingAmount != null) ? d.remainingAmount : (d.total || 0);
            if (d.paid === true) return;
            if (statut === 'payé') return;
            if (remaining <= 0.01) return;
            if ((d.total || 0) <= 0) return;
            if (statut !== 'crédit' && statut !== 'partiel') return;
            if (remaining > 0.01) total += remaining;
        });
    } catch(e) { console.warn('⚠️ Erreur crédit client:', e); }
    clientCreditsCache[clientId] = total;
    return total;
}

async function updateClientCreditDisplay(clientId) {
    var displayEl = document.getElementById('clientCreditDisplay');
    if (!displayEl) return;
    if (!clientId) { displayEl.textContent = ''; displayEl.style.display = 'none'; displayEl.onclick = null; return; }
    var total = await loadClientCredits(clientId);
    if (total > 0) {
        displayEl.textContent = '💳 Crédit: ' + total.toFixed(2) + ' MAD (cliquez pour voir)';
        displayEl.style.display = 'block';
        displayEl.style.color = '#FF5B5B';
        displayEl.style.fontWeight = '700';
        displayEl.style.fontSize = '18px';
        displayEl.style.cursor = 'pointer';
        displayEl.style.textDecoration = 'underline dotted';
        displayEl.onclick = function() {
            localStorage.setItem('posSelectedCreditClientId', clientId);
            localStorage.setItem('posSelectedCreditClientName', posCurrentClient ? posCurrentClient.name : '');
            if (typeof navigateTo === 'function') navigateTo('credits');
        };
    } else {
        displayEl.textContent = '✅ Aucun crédit';
        displayEl.style.display = 'block';
        displayEl.style.color = '#22C55E';
        displayEl.style.fontWeight = '700';
        displayEl.style.fontSize = '18px';
        displayEl.onclick = null;
    }
}

async function preloadPosData() {
    if (typeof CacheDB === 'undefined') return;
    try { await Promise.allSettled([CacheDB.getAll('categories'), CacheDB.getAll('products'), CacheDB.getAll('clients'), CacheDB.getAll('stock')]); } catch(e) {}
}
preloadPosData();

function posToggleTools() {
    posToolsVisible = !posToolsVisible;
    var tc = document.getElementById('posToolsContainer');
    if (tc) { tc.style.display = posToolsVisible ? 'flex' : 'none'; }
}

function applyDynamicContentScroll() {
    var container = document.getElementById('dynamicContent');
    if (container) {
        container.style.overflowY = 'auto';
        container.style.overflowX = 'hidden';
        container.style.height = 'auto';
        container.style.minHeight = '100vh';
        container.style.maxHeight = 'none';
        container.style.paddingBottom = '0';
        container.style.position = 'relative';
    }
}

// ==================== CHARGEMENT PAGE POS ====================
async function loadPosPage(c){
    applyDynamicContentScroll();
    posChargerToutesDonneesPaniers();
    posLoadMultiCarts();

    var savedState = localStorage.getItem('posSavedState');
    var shouldRestore = false, restoredState = null;
    if (savedState) {
        try {
            var state = JSON.parse(savedState);
            if (state.timestamp && (Date.now() - state.timestamp) < 300000) { shouldRestore = true; restoredState = state; }
            else localStorage.removeItem('posSavedState');
        } catch(e) { localStorage.removeItem('posSavedState'); }
    }

    if (!shouldRestore) { posResetCart(); posStep = 1; }
    else {
        posCart = restoredState.cart || []; window.posCart = posCart;
        posStep = restoredState.step || 1;
        posCurrentClient = restoredState.client || null;
        posCurrentTable = restoredState.table || '';
        posPaymentMethod = restoredState.paymentMethod || 'espece';
        posDiscountMAD = restoredState.discountMAD || 0;
        posAmountGiven = restoredState.amountGiven || 0;
    }

    posCommandesFilterText=''; posCommandesSortField='createdAt'; posCommandesSortOrder='desc';
    posSearchQuery=''; productIndexBuilt=false; posProductOffset=0;
    posToolsVisible = (window.innerWidth >= 1024);
    posCategoriesList=[]; posProductsList=[]; posAllClients=[]; posFilteredClients=[];

    c.innerHTML='<div style="display:flex;align-items:center;justify-content:center;min-height:60vh;"><i class="fas fa-spinner fa-spin" style="font-size:2.5rem;color:#2563EB;"></i></div>';
    setStaticBackButtonVisibility(false);
    if (shouldRestore) localStorage.removeItem('posSavedState');

    try {
        if (typeof CacheDB !== 'undefined') {
            let [cc, cp, cl] = await Promise.all([CacheDB.getAll('categories'), CacheDB.getAll('products'), CacheDB.getAll('clients')]);
            if (cc.length) posCategoriesList = cc.map(x => ({ id: x.id, nom: x.nom, imageBase64: x.imageBase64, recette: x.recette || false, ordre: x.ordre || 0 }));
            if (cp.length) { posProductsList = cp.filter(x => x.disponible !== false).map(x => ({ ...x, description: x.description || '' })); productIndexBuilt = false; }
            if (cl.length) { posAllClients = cl.map(x => ({ id: x.id, nom: x.nom, prenom: x.prenom, telephone: x.telephone, description: x.description || '' })); posFilteredClients = [...posAllClients]; }
        }
    } catch(e) { console.warn(e); }

    // Fallback si vide : charger DEMO_PRODUCTS pour reproduire l'image
    if (posProductsList.length === 0) {
        posProductsList = DEMO_PRODUCTS.slice();
        posCategoriesList = [{id:'cat-epicerie', nom:'Épicerie', ordre:1}, {id:'cat-boissons', nom:'Boissons', ordre:2}];
        productIndexBuilt = false;
    }

    if (isOnPOSPage()) renderPOS();

    // Sync Firestore (silencieux si offline)
    if (typeof db !== 'undefined') {
        setTimeout(async function(){
            try{
                const [cs, ps, cl] = await Promise.all([db.collection('categories').get(), db.collection('products').get(), db.collection('clients').limit(500).get()]);
                if (!cs.empty) { posCategoriesList=[]; cs.forEach(d=>{ let cat={id:d.id,nom:d.data().nom,imageBase64:d.data().imageBase64,recette:d.data().recette||false,ordre:d.data().ordre||0}; posCategoriesList.push(cat); if (typeof CacheDB!=='undefined') CacheDB.set('categories',d.id,cat); }); }
                if (!ps.empty) { posProductsList=[]; ps.forEach(d=>{ let dd=d.data(); if(dd.disponible!==false){ let prod={id:d.id,nom:dd.nom||'',description:dd.description||'',prixVente:dd.prixVente||0,prixPromo:dd.prixPromo||0,prixAchat:dd.prixAchat||0,stock:dd.stock,categorie:dd.categorie||'',categories:dd.categories||[],imageBase64:dd.imageBase64||''}; posProductsList.push(prod); if (typeof CacheDB!=='undefined') CacheDB.set('products',d.id,prod); } }); productIndexBuilt=false; }
                if (!cl.empty) { posAllClients=[]; cl.forEach(d=>{ let data=d.data(),cli={id:d.id,nom:data.nom,prenom:data.prenom,telephone:data.telephone,description:data.description||''}; posAllClients.push(cli); if (typeof CacheDB!=='undefined') CacheDB.set('clients',d.id,cli); }); posFilteredClients=[...posAllClients]; }
                if(isOnPOSPage()) renderPOS();
            }catch(e){ /* offline */ }
        }, 300);
    }

    try { if (typeof posChargerCommandesTables === 'function') await posChargerCommandesTables(); if (typeof posChargerCommandesEnLigneCount === 'function') await posChargerCommandesEnLigneCount(); } catch(e) {}

    if (!window._posCommandesListener) {
        setTimeout(function() { if (typeof posStartCommandesListener === 'function') posStartCommandesListener(); }, 1000);
    }
}

// ==================== RECHERCHE PRODUITS ====================
function posSearchProducts(query){
    clearTimeout(window._searchTimeout);
    window._searchTimeout = setTimeout(function(){
        posProductOffset = 0;
        posSearchQuery = query.toLowerCase().trim();
        if (posSearchQuery.length > 0) {
            posViewMode = 'products';
            posSelectedCategoryForView = null;
            posSelectedCategory = 'all';
        } else {
            posViewMode = 'categories';
        }
        if(posSearchQuery.length > 0 && !posSearchCache[posSearchQuery]) {
            if (typeof fastSearch === 'function') posSearchCache[posSearchQuery] = fastSearch(posSearchQuery).slice();
        }
        if(isOnPOSPage()) filterProductGrid();
    }, 80);
}
function clearPosSearch() {
    var input = document.getElementById('posSearchInput');
    if (input) {
        input.value = ''; posSearchQuery = ''; posProductOffset = 0;
        posViewMode = 'categories';
        if (isOnPOSPage()) filterProductGrid();
        input.focus();
        var clearBtn = document.getElementById('posSearchClearBtn');
        if (clearBtn) clearBtn.style.display = 'none';
    }
}
function clearClientSearch() {
    var input = document.getElementById('posClientSearchInput');
    if (input) {
        input.value = ''; posCurrentClient = null; posCurrentTable = '';
        var dropdown = document.getElementById('posClientDropdown'); if (dropdown) dropdown.style.display = 'none';
        var creditDisplay = document.getElementById('clientCreditDisplay'); if (creditDisplay) creditDisplay.style.display = 'none';
        updatePaymentButtons();
        if (isOnPOSPage()) renderPOS();
        input.focus();
        var clearBtn = document.getElementById('posClientClearBtn'); if (clearBtn) clearBtn.style.display = 'none';
    }
}
function loadMoreProducts(){ posProductOffset+=posProductBatchSize; filterProductGrid(); }

// ==================== GRILLE PRODUITS ====================
function filterProductGrid(){
    if(!isOnPOSPage() || posStep !== 1) return;
    var grid = document.getElementById('posProductGrid');
    if(!grid) return;

    // CATÉGORIES (vue initiale = Épicerie / Boissons)
    if (posViewMode === 'categories' && !posSearchQuery) {
        afficherCategories(grid);
        return;
    }

    var f;
    if (posSearchCache[posSearchQuery]) f = posSearchCache[posSearchQuery].slice();
    else { f = fastSearch(posSearchQuery); posSearchCache[posSearchQuery] = f.slice(); }

    if (posSelectedCategory && posSelectedCategory !== 'all') {
        f = f.filter(function(p) {
            if (p.categories && p.categories.length > 0) return p.categories.includes(posSelectedCategory);
            return p.categorie === posSelectedCategory;
        });
    }
    f.sort(function(a,b){ return (a.nom||'').localeCompare(b.nom||''); });

    var totalProducts = f.length;
    var displayProducts = f.slice(0, posProductOffset + posProductBatchSize);
    posHasMoreProducts = (posProductOffset + posProductBatchSize) < totalProducts;

    // 4 colonnes à 1536px
    grid.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
    grid.style.gap = '18px';
    grid.style.overflowX = 'hidden';
    grid.style.overflowY = 'auto';

    var html = '';
    if(totalProducts === 0){
        html += '<div style="grid-column:1/-1;text-align:center;padding:60px 20px;"><i class="fas fa-search" style="font-size:3rem;color:#BFDBFE;"></i><p style="color:#6B7280;margin-top:16px;font-size:15px;">Aucun produit trouvé</p></div>';
    } else {
        for(var j = 0; j < displayProducts.length; j++){
            var p = displayProducts[j];
            var pr = p.prixPromo && p.prixPromo > 0 ? p.prixPromo : p.prixVente;
            var img = p.imageBase64 || '';
            var dn = escapeHtml(p.nom);

            // Carte produit fidèle à l'image
            html += '<div class="pos-product-card" onclick="posAddToCartOrOpenOptions(\'' + p.id + '\')" style="' +
                'position:relative;background:#FFFFFF;border-radius:18px;padding:14px 12px 12px 12px;' +
                'box-shadow:0 4px 14px rgba(37,99,235,0.10), 0 1px 3px rgba(0,0,0,0.04);' +
                'cursor:pointer;display:flex;flex-direction:column;min-height:168px;' +
                'transition:transform .2s ease, box-shadow .2s ease;overflow:hidden;">' +
                '<div style="display:flex;justify-content:center;align-items:center;height:88px;margin-bottom:10px;">' +
                    (img ? '<img src="'+escapeHtml(img)+'" alt="" style="max-height:88px;max-width:100%;object-fit:contain;filter:drop-shadow(0 6px 10px rgba(0,0,0,.15));" onerror="this.style.display=\'none\';this.parentNode.innerHTML=\'<i class=\\\'fas fa-box\\\' style=\\\'font-size:48px;color:#93C5FD;\\\'></i>\'">'
                         : '<i class="fas fa-box" style="font-size:48px;color:#93C5FD;"></i>') +
                '</div>' +
                '<div style="font-size:12.5px;font-weight:800;color:#0B1E47;letter-spacing:.2px;line-height:1.25;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+dn+'</div>' +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">' +
                    '<span style="font-size:16px;font-weight:800;color:#1D4ED8;">'+pr.toFixed(0)+' DH</span>' +
                    '<button onclick="event.stopPropagation();posAddToCartOrOpenOptions(\'' + p.id + '\')" style="width:28px;height:28px;border-radius:50%;border:none;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;font-size:16px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(37,99,235,.45);line-height:1;">+</button>' +
                '</div>' +
            '</div>';
        }
        if(posHasMoreProducts) html += '<div style="grid-column:1/-1;text-align:center;padding:14px;"><button onclick="loadMoreProducts()" style="padding:10px 24px;border:none;border-radius:12px;background:#2563EB;color:#fff;font-weight:700;cursor:pointer;">Afficher plus</button></div>';
    }
    grid.innerHTML = html;
    updateClearButtonVisibility();
}

// ==================== CATÉGORIES (Épicerie / Boissons) ====================
function afficherCategories(grid) {
    grid.style.gridTemplateColumns = '1fr 1fr';
    grid.style.gap = '18px';
    grid.style.marginBottom = '18px';
    // On affiche en fait la grille de produits de la catégorie active (Épicerie par défaut) + les boutons catégorie
    var cats = [
        { nom: 'Épicerie', icone: 'fa-shopping-basket' },
        { nom: 'Boissons', icone: 'fa-mug-hot' }
    ];
    var activeCat = posSelectedCategory && posSelectedCategory !== 'all' ? posSelectedCategory : 'Épicerie';
    posSelectedCategory = activeCat;

    var barHtml = '<div class="pos-categories-bar" style="grid-column:1/-1;display:flex;gap:14px;flex-wrap:wrap;">';
    cats.forEach(function(c){
        var active = (c.nom === activeCat);
        barHtml += '<button onclick="posFilterCategory(\''+escapeHtml(c.nom)+'\')" style="' +
            'flex:0 0 auto;min-width:180px;padding:12px 26px;border-radius:999px;border:none;cursor:pointer;' +
            'font-weight:700;font-size:14px;display:inline-flex;align-items:center;gap:10px;transition:all .2s;' +
            (active
                ? 'background:linear-gradient(135deg,#3B82F6 0%,#2563EB 60%,#1D4ED8 100%);color:#fff;box-shadow:0 8px 20px rgba(37,99,235,.45);'
                : 'background:#FFFFFF;color:#1E3A8A;box-shadow:0 4px 12px rgba(37,99,235,.10);') +
            '">' +
            '<i class="fas '+c.icone+'" style="font-size:15px;"></i> ' + c.nom +
        '</button>';
    });
    barHtml += '</div>';

    // Le reste = les produits de la catégorie active
    var filtered = posProductsList.filter(function(p){
        if (p.categories && p.categories.length > 0) return p.categories.includes(activeCat);
        return p.categorie === activeCat;
    });
    if (filtered.length === 0) filtered = posProductsList.slice();

    var cardsHtml = '';
    filtered.slice(0, posProductOffset + posProductBatchSize).forEach(function(p){
        var pr = p.prixPromo && p.prixPromo > 0 ? p.prixPromo : p.prixVente;
        var img = p.imageBase64 || '';
        cardsHtml += '<div class="pos-product-card" onclick="posAddToCartOrOpenOptions(\'' + p.id + '\')" style="' +
            'position:relative;background:#FFFFFF;border-radius:18px;padding:14px 12px 12px 12px;' +
            'box-shadow:0 4px 14px rgba(37,99,235,0.10), 0 1px 3px rgba(0,0,0,0.04);' +
            'cursor:pointer;display:flex;flex-direction:column;min-height:168px;' +
            'transition:transform .2s ease, box-shadow .2s ease;overflow:hidden;">' +
            '<div style="display:flex;justify-content:center;align-items:center;height:88px;margin-bottom:10px;">' +
                (img ? '<img src="'+escapeHtml(img)+'" alt="" style="max-height:88px;max-width:100%;object-fit:contain;filter:drop-shadow(0 6px 10px rgba(0,0,0,.15));" onerror="this.style.display=\'none\';this.parentNode.innerHTML=\'<i class=\\\'fas fa-box\\\' style=\\\'font-size:48px;color:#93C5FD;\\\'></i>\'">'
                     : '<i class="fas fa-box" style="font-size:48px;color:#93C5FD;"></i>') +
            '</div>' +
            '<div style="font-size:12.5px;font-weight:800;color:#0B1E47;letter-spacing:.2px;line-height:1.25;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+escapeHtml(p.nom)+'</div>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">' +
                '<span style="font-size:16px;font-weight:800;color:#1D4ED8;">'+pr.toFixed(0)+' DH</span>' +
                '<button onclick="event.stopPropagation();posAddToCartOrOpenOptions(\'' + p.id + '\')" style="width:28px;height:28px;border-radius:50%;border:none;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;font-size:16px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(37,99,235,.45);line-height:1;">+</button>' +
            '</div>' +
        '</div>';
    });

    grid.innerHTML = barHtml + '<div style="grid-column:1/-1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;">' + cardsHtml + '</div>';
}
function selectionnerCategorie(catName) { posSelectedCategory = catName; posViewMode = 'products'; filterProductGrid(); }
function retournerCategories() { posViewMode = 'categories'; posSelectedCategory = 'all'; filterProductGrid(); }
function posFilterCategory(ca){ if (ca === 'all') retournerCategories(); else selectionnerCategorie(ca); }

// ==================== AJOUT AU PANIER ====================
function posAddToCartOrOpenOptions(pid){
    var p=posProductsList.find(function(x){ return x.id===pid; });
    if(!p) return;
    if(p.stock!==undefined&&p.stock<=0){ alert('Rupture'); return; }
    var cat=posCategoriesList.find(function(c){ return c.nom===p.categorie; }), isRecette=cat&&cat.recette===true;
    if(isRecette && posCurrentProductIngredients.length>0){ posCurrentProductId=pid; posOpenOptionsModal(pid); }
    else {
        var ex=posCart.find(function(x){ return x.id===pid; });
        if(ex){ if(p.stock!==undefined&&ex.quantite>=p.stock){ alert('Stock insuffisant'); return; } ex.quantite+=1; }
        else { var pr=p.prixPromo&&p.prixPromo>0?p.prixPromo:p.prixVente; posCart.push({id:p.id,nom:p.nom,prixUnitaire:pr,prixAchat:p.prixAchat||0,prixPromo:p.prixPromo||0,prixVente:p.prixVente||0,quantite:1,categorie:p.categorie||'',imageBase64:p.imageBase64||'',sauces:[],interdits:[],epice:'Normal',sel:'Normal'}); }
        window.posCart = posCart;
        if(typeof window.onProductAdded==='function') window.onProductAdded(p.id);
        updateCartOnly();
    }
    posMultiCarts[posCurrentCartId] = posCart.slice();
    posSauvegarderDonneesPanier(posCurrentCartId);
    posSaveMultiCarts();
}

// ==================== MODAL OPTIONS (ingrédients / stock) ====================
async function posOpenOptionsModal(pid) {
    var p = posProductsList.find(function(x) { return x.id === pid; });
    if (!p) return;
    if (p.stock !== undefined && p.stock <= 0) { alert('Rupture'); return; }
    try {
        var doc = await db.collection('products').doc(pid).get();
        if (doc.exists) posCurrentProductIngredients = doc.data().ingredients || [];
        else posCurrentProductIngredients = [];
    } catch(e) { posCurrentProductIngredients = []; }

    if (typeof allStockData === 'undefined' || allStockData.length === 0) {
        try {
            const snap = await db.collection('stock').orderBy('nom').get();
            allStockData = [];
            snap.forEach(function(d) { var dd = d.data(); dd.id = d.id; allStockData.push(dd); });
        } catch(e) {}
    }
    var grouped = {};
    posCurrentProductIngredients.forEach(function(ing) {
        var stockItem = allStockData.find(function(s) { return s.id === ing.idStock; });
        var cat = stockItem ? (stockItem.categorie || 'Ingrédients') : 'Ingrédients';
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push({ nom: ing.nom, idStock: ing.idStock, quantite: ing.quantite || 1, unite: ing.unite || (stockItem ? (stockItem.unite || '') : ''), stockDisponible: stockItem ? (stockItem.quantite || 0) : 0 });
    });
    posCurrentProductId = pid;
    var h = '<h4 style="font-size:1.2rem;margin-bottom:12px;">' + escapeHtml(p.nom) + '</h4>';
    h += '<p style="color:#6F767E;font-size:0.85rem;margin-bottom:12px;">Cochez les ingrédients à déduire du stock :</p>';
    if (Object.keys(grouped).length === 0) h += '<div style="color:#9A9FA5;padding:12px;">Aucun ingrédient</div>';
    else {
        Object.keys(grouped).forEach(function(cat) {
            h += '<div style="margin-bottom:14px;"><label style="font-weight:700;font-size:0.9rem;display:block;margin-bottom:4px;">🥫 ' + escapeHtml(cat) + '</label><div style="display:flex;flex-wrap:wrap;gap:8px;">';
            grouped[cat].forEach(function(ing) {
                var disabled = ing.stockDisponible <= 0 ? 'disabled' : '';
                h += '<label style="display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:10px;background:#F8FAFC;cursor:pointer;flex-wrap:wrap;">';
                h += '<input type="checkbox" class="pos-ingredient-check" value="' + escapeHtml(ing.nom) + '" data-stock-id="' + escapeHtml(ing.idStock || '') + '" data-unite="' + escapeHtml(ing.unite || '') + '" ' + disabled + ' onchange="posToggleIngredientQty(this)">';
                h += '<span>' + escapeHtml(ing.nom) + '</span>';
                h += '<input type="number" class="pos-ingredient-qty" value="' + (ing.quantite || 1) + '" min="1" step="1" data-nom="' + escapeHtml(ing.nom) + '" data-stock-id="' + escapeHtml(ing.idStock || '') + '" disabled style="width:70px;padding:4px 6px;background:#E5E7EB;border-radius:8px;font-size:0.8rem;font-weight:700;text-align:center;color:#9A9FA5;">';
                h += '</label>';
            });
            h += '</div></div>';
        });
    }
    h += '<div style="text-align:right;margin-top:16px;display:flex;gap:10px;justify-content:flex-end;"><button onclick="closeModal()" style="font-size:0.9rem;padding:10px 20px;border:none;border-radius:10px;background:#F3F4F6;cursor:pointer;">Annuler</button><button onclick="posConfirmOptions()" style="font-size:0.9rem;padding:10px 24px;border:none;border-radius:10px;background:#2563EB;color:#fff;cursor:pointer;"><i class="fas fa-check"></i> Ajouter</button></div>';
    if (typeof openModal === 'function') openModal('Personnaliser - ' + escapeHtml(p.nom), h);
}
function posToggleIngredientQty(checkbox) {
    var label = checkbox.closest('label'); if (!label) return;
    var qtyInput = label.querySelector('.pos-ingredient-qty'); if (!qtyInput) return;
    qtyInput.disabled = !checkbox.checked;
    qtyInput.style.background = checkbox.checked ? '#FFFFFF' : '#E5E7EB';
    qtyInput.style.color = checkbox.checked ? '#0F172A' : '#9A9FA5';
    if (checkbox.checked) { qtyInput.focus(); qtyInput.select(); }
}
function posConfirmOptions() {
    var p = posProductsList.find(function(x) { return x.id === posCurrentProductId; });
    if (!p) { if (typeof closeModal === 'function') closeModal(); return; }
    var ingredientsAvecQuantite = [], ingredientsExclus = [];
    document.querySelectorAll('.pos-ingredient-check').forEach(function(checkbox) {
        var label = checkbox.closest('label'); if (!label) return;
        var qtyInput = label.querySelector('.pos-ingredient-qty');
        var nom = checkbox.value, stockId = checkbox.getAttribute('data-stock-id'), unite = checkbox.getAttribute('data-unite') || '';
        if (checkbox.checked) {
            var quantite = parseInt(qtyInput ? qtyInput.value : 1, 10) || 1;
            if (stockId) ingredientsAvecQuantite.push({ nom: nom, idStock: stockId, quantite: quantite, unite: unite });
        } else ingredientsExclus.push(nom.toLowerCase().trim());
    });
    var ex = posCart.find(function(x) { return x.id === posCurrentProductId; });
    if (ex) { ex.quantite += 1; ex.ingredientsAvecQuantite = ingredientsAvecQuantite; ex.ingredientsExclus = ingredientsExclus; }
    else {
        var pr = p.prixPromo && p.prixPromo > 0 ? p.prixPromo : p.prixVente;
        posCart.push({id: p.id, nom: p.nom, prixUnitaire: pr, prixAchat: p.prixAchat || 0, prixPromo: p.prixPromo || 0, prixVente: p.prixVente || 0, quantite: 1, categorie: p.categorie || '', imageBase64: p.imageBase64 || '', sauces: [], interdits: [], epice: 'Normal', sel: 'Normal', ingredientsExclus: ingredientsExclus, ingredientsAvecQuantite: ingredientsAvecQuantite});
    }
    if (typeof decrementerIngredientsStock === 'function') decrementerIngredientsStock(posCurrentProductId, ingredientsExclus, ingredientsAvecQuantite);
    if (typeof closeModal === 'function') closeModal();
    updateCartOnly();
    posMultiCarts[posCurrentCartId] = posCart.slice();
    posSauvegarderDonneesPanier(posCurrentCartId);
    posSaveMultiCarts();
}

// ==================== DÉCRÉMENT STOCK INGRÉDIENTS (inchangé) ====================
function decrementerIngredientsStock(productId, ingredientsExclus, ingredientsAvecQuantite) {
    if (typeof db === 'undefined') return;
    db.collection('products').doc(productId).get().then(function(doc) {
        if (!doc.exists) return;
        var ingredients = doc.data().ingredients || [];
        if (ingredientsAvecQuantite && ingredientsAvecQuantite.length > 0) {
            ingredientsAvecQuantite.forEach(function(customIng) {
                if (!customIng.idStock || customIng.quantite <= 0) return;
                db.collection('stock').doc(customIng.idStock).get().then(function(stockDoc) {
                    if (!stockDoc.exists) return;
                    var nouveauStock = Math.max(0, (stockDoc.data().quantite || 0) - customIng.quantite);
                    db.collection('stock').doc(customIng.idStock).update({ quantite: nouveauStock, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }).then(function() {
                        var si = allStockData.find(function(s) { return s.id === customIng.idStock; });
                        if (si) { si.quantite = nouveauStock; if (typeof CacheDB!=='undefined') CacheDB.set('stock', customIng.idStock, si); }
                    });
                });
            });
            return;
        }
        ingredients.forEach(function(ing) {
            var isExcluded = ingredientsExclus.some(function(excl) { return excl === ing.nom.toLowerCase().trim(); });
            if (!isExcluded && ing.idStock) {
                var quantite = ing.quantite || 1;
                db.collection('stock').doc(ing.idStock).get().then(function(stockDoc) {
                    if (!stockDoc.exists) return;
                    var nouveauStock = Math.max(0, (stockDoc.data().quantite || 0) - quantite);
                    db.collection('stock').doc(ing.idStock).update({ quantite: nouveauStock, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }).then(function() {
                        var si = allStockData.find(function(s) { return s.id === ing.idStock; });
                        if (si) { si.quantite = nouveauStock; if (typeof CacheDB!=='undefined') CacheDB.set('stock', ing.idStock, si); }
                    });
                });
            }
        });
    });
}

// ==================== PANIER (rendu fidèle à l'image) ====================
function updateCartOnly(){
    if(!isOnPOSPage()) return;

    // Mise à jour du panier droit
    var cartPanel = document.getElementById('posCartPanel');
    if (!cartPanel) { renderPOS(); return; }

    var html = '';
    html += '<div style="display:flex;align-items:center;justify-content:space-between;padding:0 0 18px 0;">';
    html += '<div style="display:flex;align-items:center;gap:12px;">';
    html += '<i class="fas fa-shopping-cart" style="font-size:26px;color:#1D4ED8;"></i>';
    html += '<span style="font-size:24px;font-weight:800;color:#0B1E47;">Panier</span>';
    html += '<span style="display:inline-flex;min-width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#EF4444,#DC2626);color:#fff;font-size:14px;font-weight:800;align-items:center;justify-content:center;padding:0 8px;box-shadow:0 3px 8px rgba(239,68,68,.4);">'+posCart.length+'</span>';
    html += '</div>';
    html += '<button onclick="posResetCart()" style="background:#FEE2E2;color:#DC2626;border:none;border-radius:999px;padding:9px 18px;font-weight:700;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;"><i class="fas fa-trash-alt"></i> Vider</button>';
    html += '</div>';

    html += '<div class="pos-cart-items" style="flex:1;overflow-y:auto;padding:0;display:flex;flex-direction:column;gap:12px;">';
    if (posCart.length === 0) {
        html += '<div style="text-align:center;padding:40px 10px;color:#94A3B8;"><i class="fas fa-shopping-basket" style="font-size:42px;color:#BFDBFE;"></i><p style="margin-top:12px;font-size:14px;">Panier vide</p></div>';
    } else {
        for (var k = 0; k < posCart.length; k++) {
            var it = posCart[k];
            var img = it.imageBase64 || '';
            html += '<div class="pos-cart-item" style="display:flex;align-items:center;gap:12px;padding:10px 8px;background:#FFFFFF;border-radius:14px;box-shadow:0 2px 8px rgba(37,99,235,.08);">' +
                '<div style="width:56px;height:56px;flex:0 0 56px;display:flex;align-items:center;justify-content:center;">' +
                    (img ? '<img src="'+escapeHtml(img)+'" alt="" style="max-width:56px;max-height:56px;object-fit:contain;">'
                         : '<i class="fas fa-box" style="font-size:28px;color:#93C5FD;"></i>') +
                '</div>' +
                '<div style="flex:1;min-width:0;">' +
                    '<div style="font-size:13px;font-weight:800;color:#0B1E47;text-transform:uppercase;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+escapeHtml(it.nom)+'</div>' +
                    '<div style="margin-top:4px;display:flex;align-items:center;gap:8px;">' +
                        '<span style="font-size:16px;font-weight:800;color:#1D4ED8;">'+it.prixUnitaire.toFixed(0)+' DH</span>' +
                    '</div>' +
                '</div>' +
                '<div style="display:flex;align-items:center;gap:6px;">' +
                    '<button onclick="posUpdateQty('+k+',-1)" style="width:30px;height:30px;border-radius:50%;border:none;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;font-weight:800;cursor:pointer;font-size:16px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(37,99,235,.35);">−</button>' +
                    '<span style="min-width:24px;text-align:center;font-weight:800;font-size:14px;color:#0B1E47;">'+it.quantite+'</span>' +
                    '<button onclick="posUpdateQty('+k+',1)" style="width:30px;height:30px;border-radius:50%;border:none;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;font-weight:800;cursor:pointer;font-size:16px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(37,99,235,.35);">+</button>' +
                    '<button onclick="posRemoveItem('+k+')" style="width:30px;height:30px;border-radius:10px;border:none;background:#FEE2E2;color:#DC2626;cursor:pointer;font-size:14px;display:inline-flex;align-items:center;justify-content:center;"><i class="fas fa-trash-alt"></i></button>' +
                '</div>' +
            '</div>';
        }
    }
    html += '</div>';

    // Bloc remise + total + valider (fidèle à l'image)
    var st = posCalculateTotal(); var t = st - posDiscountMAD;
    html += '<div style="padding-top:14px;display:flex;flex-direction:column;gap:10px;">';
    html += '<div style="display:flex;gap:10px;align-items:center;">' +
        '<div style="flex:1;display:flex;align-items:center;gap:8px;background:#F3F7FF;border-radius:14px;padding:11px 14px;">' +
            '<i class="fas fa-tag" style="color:#3B82F6;"></i>' +
            '<input id="posDiscountMAD" type="number" min="0" step="0.01" value="'+posDiscountMAD+'" onchange="posUpdateDiscountMAD(this.value)" placeholder="Remise (%)" style="flex:1;border:none;background:transparent;outline:none;font-size:14px;font-weight:600;color:#1E3A8A;width:100%;">' +
        '</div>' +
        '<button onclick="posUpdateDiscountMAD(document.getElementById(\'posDiscountMAD\').value)" style="padding:11px 18px;border:none;border-radius:14px;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 4px 12px rgba(37,99,235,.4);">Appliquer</button>' +
    '</div>';

    html += '<div style="display:flex;align-items:center;justify-content:space-between;padding:18px 22px;border-radius:16px;background:linear-gradient(135deg,#3B82F6 0%,#2563EB 50%,#7C3AED 100%);color:#fff;box-shadow:0 8px 22px rgba(37,99,235,.45);">' +
        '<span style="font-size:20px;font-weight:700;">Total :</span>' +
        '<span style="font-size:28px;font-weight:900;letter-spacing:-.5px;">'+t.toFixed(0)+' DH</span>' +
    '</div>';

    html += '<button onclick="posGoToStep2()" '+(posCart.length===0?'disabled':'')+' style="padding:18px;border:none;border-radius:16px;background:'+(posCart.length===0?'#CBD5E1':'linear-gradient(135deg,#3B82F6 0%,#06B6D4 45%,#8B5CF6 100%)')+';color:#fff;font-size:20px;font-weight:800;cursor:'+(posCart.length===0?'not-allowed':'pointer')+';box-shadow:'+(posCart.length===0?'none':'0 10px 26px rgba(59,130,246,.5)')+';display:flex;align-items:center;justify-content:center;gap:10px;letter-spacing:.3px;">' +
        '<i class="fas fa-check"></i> Valider</button>';
    html += '</div>';

    cartPanel.innerHTML = html;
}

// ==================== RENDER POS ====================
function renderPOS(){
    applyDynamicContentScroll();
    if(!isOnPOSPage()) return;
    var now=Date.now(); if(now-posLastRenderTime<100&&posCart.length>0) return; posLastRenderTime=now;
    var c=document.getElementById('dynamicContent'); if(!c) return;
    buildFullPOS(c);
}

function getNextFactureNum(){
    factureCounter=parseInt(localStorage.getItem('factureCounter'))||0;
    factureCounter++; localStorage.setItem('factureCounter',factureCounter);
    return 'FACT-'+new Date().getFullYear()+'-'+String(factureCounter).padStart(5,'0');
}

// ==================== CONSTRUCTION DE L'INTERFACE FIDÈLE À L'IMAGE ====================
function buildFullPOS(c){
    if(posProductsList.length===0 && posCategoriesList.length===0){
        c.innerHTML='<div style="text-align:center;padding:60px;"><i class="fas fa-spinner fa-spin" style="font-size:2rem;color:#2563EB;"></i></div>';
        return;
    }

    // Étapes Panier (1) / Paiement (2) — barre du haut
    var stepBar = '' +
        '<div style="display:flex;align-items:center;gap:22px;">' +
            '<div onclick="posNaviguerEtape(1)" style="display:flex;align-items:center;gap:10px;cursor:pointer;">' +
                '<span style="width:34px;height:34px;border-radius:50%;background:'+(posStep===1?'#2563EB':'#FFFFFF')+';color:'+(posStep===1?'#fff':'#1E3A8A')+';display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;box-shadow:0 4px 10px rgba(37,99,235,.3);">1</span>' +
                '<span style="font-weight:700;color:#0B1E47;font-size:15px;">Panier</span>' +
            '</div>' +
            '<div style="width:34px;height:2px;background:#BFDBFE;"></div>' +
            '<div onclick="posNaviguerEtape(2)" style="display:flex;align-items:center;gap:10px;cursor:pointer;">' +
                '<span style="width:34px;height:34px;border-radius:50%;background:'+(posStep===2?'#2563EB':'#FFFFFF')+';color:'+(posStep===2?'#fff':'#1E3A47')+';display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;box-shadow:0 4px 10px rgba(37,99,235,.2);">2</span>' +
                '<span style="font-weight:700;color:#0B1E47;font-size:15px;">Paiement</span>' +
            '</div>' +
        '</div>';

    // Onglets multi-paniers
    var cartKeys = Object.keys(posMultiCarts);
    var cartTabs = '';
    cartKeys.forEach(function(cid){
        var isActive = cid === posCurrentCartId;
        var cnt = (posMultiCarts[cid] || []).length;
        var tot = 0;
        (posMultiCarts[cid] || []).forEach(function(it){ tot += (it.prixUnitaire||0)*(it.quantite||0); });
        cartTabs += '<div onclick="posSwitchToCart(\''+cid+'\')" style="display:flex;align-items:center;gap:8px;padding:10px 16px;border-radius:14px;cursor:pointer;' +
            (isActive ? 'background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;box-shadow:0 6px 16px rgba(37,99,235,.45);' : 'background:#FFFFFF;color:#1E3A8A;box-shadow:0 2px 8px rgba(37,99,235,.10);') +
            '">' +
            '<i class="fas fa-shopping-bag" style="font-size:14px;"></i>' +
            '<span style="font-weight:700;font-size:13px;">'+cid.replace('panier','Panier ')+'</span>' +
            '<span style="font-weight:800;font-size:13px;opacity:.9;">'+tot.toFixed(0)+' DH</span>' +
            (cartKeys.length > 1 ? '<span onclick="event.stopPropagation();posDeleteCart(\''+cid+'\')" style="margin-left:4px;opacity:.7;">✕</span>' : '') +
        '</div>';
    });
    var newCartBtn = '<button onclick="posCreateNewCart()" '+(cartKeys.length>=MAX_PANIERS?'disabled':'')+' style="padding:10px 18px;border:none;border-radius:14px;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 6px 16px rgba(37,99,235,.4);display:inline-flex;align-items:center;gap:8px;'+(cartKeys.length>=MAX_PANIERS?'opacity:.5;cursor:not-allowed;':'')+'">+ Nouveau panier</button>';

    // Barre outils (recherche / micro / gemini / tables / en ligne)
    var toolsBar = '' +
        '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">' +
            '<div style="flex:1;min-width:260px;display:flex;align-items:center;gap:10px;background:#FFFFFF;border-radius:14px;padding:0 16px;height:52px;box-shadow:0 4px 14px rgba(37,99,235,.12);">' +
                '<i class="fas fa-search" style="color:#3B82F6;"></i>' +
                '<input id="posSearchInput" type="text" placeholder="Rechercher un produit..." value="'+escapeHtml(posSearchQuery)+'" onkeyup="posSearchProducts(this.value);updateClearButtonVisibility();" style="flex:1;border:none;outline:none;background:transparent;font-size:14px;font-weight:600;color:#0B1E47;">' +
                '<button id="posSearchClearBtn" onclick="clearPosSearch()" style="display:'+(posSearchQuery?'inline-flex':'none')+';border:none;background:transparent;cursor:pointer;color:#94A3B8;font-size:16px;"><i class="fas fa-times-circle"></i></button>' +
            '</div>' +
            '<button id="posMicBtn" onclick="posToggleVoiceSearch()" title="Recherche vocale" style="width:52px;height:52px;border-radius:50%;border:none;background:#fff;color:#1D4ED8;cursor:pointer;box-shadow:0 4px 14px rgba(37,99,235,.18);font-size:18px;"><i class="fas fa-microphone"></i></button>' +
            '<button id="posGeminiBtn" onclick="posOuvrirCommandeVocaleGemini()" title="Gemini" style="padding:0 22px;height:52px;border:none;border-radius:999px;background:linear-gradient(135deg,#8B5CF6,#6D28D9);color:#fff;font-weight:800;font-size:14px;cursor:pointer;box-shadow:0 6px 18px rgba(139,92,246,.45);display:inline-flex;align-items:center;gap:8px;">Gemini ✨</button>' +
            '<button id="posTablesBtn" onclick="posAfficherCommandesTables()" style="padding:0 18px;height:52px;border:none;border-radius:999px;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 6px 16px rgba(37,99,235,.4);display:inline-flex;align-items:center;gap:8px;">🍽️ Tables <span style="background:#EF4444;color:#fff;border-radius:999px;padding:2px 8px;font-size:11px;">'+posCommandesTablesCount+'</span></button>' +
            '<button id="posEnLigneBtn" onclick="navigateTo(\'commandes\')" style="padding:0 18px;height:52px;border:none;border-radius:999px;background:#FFFFFF;color:#1D4ED8;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 4px 14px rgba(37,99,235,.15);display:inline-flex;align-items:center;gap:8px;">🌐 En ligne <span style="background:#EF4444;color:#fff;border-radius:999px;padding:2px 8px;font-size:11px;">'+posCommandesEnLigneCount+'</span></button>' +
        '</div>';

    var st = posCalculateTotal();
    var t = st - posDiscountMAD;

    var h = '' +
    '<div class="pos-container" style="' +
        'display:flex;flex-direction:column;gap:16px;padding:20px 24px 0 24px;min-height:calc(100vh - 40px);' +
        'background:radial-gradient(circle at 15% 10%, #EAF2FF 0%, transparent 45%), radial-gradient(circle at 90% 85%, #E7F6FF 0%, transparent 45%), #F3F8FF;' +
        'border-radius:0;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0B1E47;">' +

        // HEADER : logo + étapes + multi-paniers
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;">' +
            '<div style="display:flex;align-items:center;gap:14px;">' +
                '<div style="width:48px;height:48px;border-radius:14px;background:linear-gradient(135deg,#2563EB,#1D4ED8);display:inline-flex;align-items:center;justify-content:center;box-shadow:0 8px 18px rgba(37,99,235,.45);">' +
                    '<i class="fas fa-shopping-cart" style="color:#fff;font-size:20px;"></i>' +
                '</div>' +
                '<div>' +
                    '<div style="font-size:20px;font-weight:900;color:#0B1E47;letter-spacing:-.5px;">E-SOLUTION-pos</div>' +
                    '<div style="font-size:12px;color:#64748B;font-weight:600;">Mini-Market &amp; Coffee</div>' +
                '</div>' +
            '</div>' +
            stepBar +
            '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' + cartTabs + newCartBtn + '</div>' +
        '</div>' +

        // BARRE OUTILS
        toolsBar +

        // CORPS PRINCIPAL : produits à gauche, panier à droite
        '<div class="pos-row" style="display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:18px;flex:1;align-items:start;">' +

            // PANNEAU PRODUITS
            '<div class="pos-products-panel" style="background:#FFFFFF;border-radius:22px;padding:16px;box-shadow:0 8px 24px rgba(37,99,235,.10);display:flex;flex-direction:column;min-height:660px;max-height:calc(100vh - 280px);overflow:hidden;">' +
                '<div class="pos-products-grid" id="posProductGrid" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;overflow-y:auto;overflow-x:hidden;padding-right:4px;"></div>' +
            '</div>' +

            // PANNEAU PANIER
            '<div id="posCartPanel" class="pos-cart-panel" style="background:#FFFFFF;border-radius:22px;padding:18px;box-shadow:0 8px 24px rgba(37,99,235,.12);display:flex;flex-direction:column;min-height:660px;max-height:calc(100vh - 280px);"></div>' +
        '</div>' +

        // BARRE DE STATUT (comme en bas de l'image)
        '<div style="display:flex;align-items:center;justify-content:space-between;padding:14px 8px 20px 8px;font-size:13px;color:#475569;">' +
            '<div style="display:flex;align-items:center;gap:22px;">' +
                '<span style="display:inline-flex;align-items:center;gap:8px;"><span style="width:10px;height:10px;border-radius:50%;background:'+(navigator.onLine?'#22C55E':'#EF4444')+';box-shadow:0 0 8px '+(navigator.onLine?'#22C55E':'#EF4444')+';"></span><b>'+(navigator.onLine?'En ligne':'Hors ligne')+'</b></span>' +
                '<span><i class="fas fa-clock"></i> '+new Date().toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})+'</span>' +
                '<span>Caissier : <b>'+(window.currentUserData ? escapeHtml(window.currentUserData.userData.prenom+' '+window.currentUserData.userData.nom) : 'Youssef')+'</b></span>' +
            '</div>' +
            '<div style="font-style:italic;color:#1D4ED8;font-weight:600;">Merci pour votre confiance ❤️</div>' +
        '</div>' +

    '</div>';

    c.innerHTML = h;

    // Rendu initial
    posViewMode = 'categories';
    posSelectedCategory = 'Épicerie';
    filterProductGrid();
    updateCartOnly();

    // Gestion du step Paiement (overlay modal fidèle à l'existant)
    if (posStep === 2) {
        renderPaymentOverlay(t);
    }
}

// ==================== PAIEMENT (overlay) ====================
function renderPaymentOverlay(t){
    var existing = document.getElementById('posPaymentOverlay');
    if (existing) existing.remove();

    var canCredit = posCurrentClient && posCurrentClient.id;
    var html = '' +
    '<div id="posPaymentOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;z-index:9990;padding:20px;">' +
        '<div style="background:#fff;border-radius:22px;max-width:600px;width:100%;max-height:90vh;overflow:auto;box-shadow:0 24px 60px rgba(0,0,0,.25);padding:24px;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">' +
                '<h3 style="margin:0;font-size:20px;color:#0B1E47;font-weight:800;">💳 Paiement</h3>' +
                '<button onclick="posGoToStep1()" style="border:none;background:#F1F5F9;border-radius:10px;padding:8px 14px;font-weight:700;cursor:pointer;">✕</button>' +
            '</div>' +
            '<div style="margin-bottom:12px;">' +
                '<label style="font-size:12px;font-weight:700;color:#475569;">Client</label>' +
                '<div style="position:relative;margin-top:6px;">' +
                    '<input id="posClientSearchInput" type="text" placeholder="🔍 Rechercher un client..." value="'+(posCurrentClient?escapeHtml(posCurrentClient.name):'')+'" onkeyup="posSearchClient(this.value)" style="width:100%;padding:12px 14px;border:none;background:#F3F7FF;border-radius:12px;font-weight:700;font-size:15px;outline:none;">' +
                    '<div id="posClientDropdown" style="display:none;position:absolute;top:100%;left:0;right:0;background:#fff;border-radius:0 0 12px 12px;box-shadow:0 8px 24px rgba(0,0,0,.12);max-height:180px;overflow-y:auto;z-index:5;"></div>' +
                    '<div id="clientCreditDisplay" style="display:none;margin-top:8px;font-weight:700;"></div>' +
                '</div>' +
                '<button onclick="posAjouterNouveauClient()" style="margin-top:8px;background:linear-gradient(135deg,#8B5CF6,#7C3AED);color:#fff;border:none;border-radius:10px;padding:8px 14px;font-weight:700;font-size:13px;cursor:pointer;">+ Nouveau client</button>' +
            '</div>' +
            '<div style="margin-bottom:12px;">' +
                '<label style="font-size:12px;font-weight:700;color:#475569;">Table</label>' +
                '<input id="posTableNum" type="text" value="'+escapeHtml(posCurrentTable)+'" onchange="posSetTable(this.value)" style="width:100%;margin-top:6px;padding:12px 14px;border:none;background:#F3F7FF;border-radius:12px;font-size:15px;outline:none;">' +
            '</div>' +
            '<div style="background:#F3F7FF;border-radius:14px;padding:14px;margin-bottom:12px;font-weight:700;color:#1E3A8A;">' +
                '<div>Articles : '+posCart.length+'</div>' +
                (posDiscountMAD>0?'<div style="color:#EF4444;margin-top:4px;">Remise : -'+posDiscountMAD.toFixed(2)+' MAD</div>':'') +
                '<div style="margin-top:6px;font-size:20px;font-weight:900;color:#0B1E47;">Total : '+t.toFixed(2)+' MAD</div>' +
            '</div>' +
            '<div style="margin-bottom:12px;">' +
                '<label style="font-size:12px;font-weight:700;color:#475569;">Vendeur</label>' +
                '<input id="posVendeur" type="text" value="'+(window.currentUserData?escapeHtml(window.currentUserData.userData.prenom+' '+window.currentUserData.userData.nom):'')+'" style="width:100%;margin-top:6px;padding:12px 14px;border:none;background:#F3F7FF;border-radius:12px;font-size:15px;outline:none;">' +
            '</div>' +
            '<div style="display:flex;gap:8px;margin-bottom:12px;">' +
                '<button onclick="posSetPaymentMethod(\'espece\')" style="flex:1;padding:12px;border:none;border-radius:12px;font-weight:800;cursor:pointer;background:'+(posPaymentMethod==='espece'?'linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;':'#F1F5F9;color:#475569;')+';">💵 Espèces</button>' +
                '<button onclick="posSetPaymentMethod(\'credit\')" '+(canCredit?'':'disabled')+' style="flex:1;padding:12px;border:none;border-radius:12px;font-weight:800;cursor:pointer;opacity:'+(canCredit?'1':'0.4')+';background:'+(posPaymentMethod==='credit'?'linear-gradient(135deg,#F59E0B,#D97706);color:#fff;':'#F1F5F9;color:#475569;')+';">💳 Crédit</button>' +
                '<button onclick="posSetPaymentMethod(\'partiel\')" '+(canCredit?'':'disabled')+' style="flex:1;padding:12px;border:none;border-radius:12px;font-weight:800;cursor:pointer;opacity:'+(canCredit?'1':'0.4')+';background:'+(posPaymentMethod==='partiel'?'linear-gradient(135deg,#8B5CF6,#7C3AED);color:#fff;':'#F1F5F9;color:#475569;')+';">🤝 Partiel</button>' +
            '</div>' +
            (posPaymentMethod==='espece'||posPaymentMethod==='partiel'?'<div style="margin-bottom:12px;"><label style="font-size:12px;font-weight:700;color:#475569;">Montant donné</label><input id="posAmountGiven" type="number" value="'+(posAmountGiven>0?posAmountGiven:'')+'" onkeyup="posCalculateChange()" style="width:100%;margin-top:6px;padding:14px;border:none;background:#F3F7FF;border-radius:12px;font-size:22px;font-weight:800;outline:none;"><div id="posChangeDisplay" style="margin-top:8px;font-size:20px;font-weight:800;"></div></div>':'') +
            '<button onclick="posFinalizeSale()" style="width:100%;padding:16px;border:none;border-radius:14px;background:linear-gradient(135deg,#3B82F6,#2563EB,#7C3AED);color:#fff;font-weight:900;font-size:17px;cursor:pointer;box-shadow:0 8px 22px rgba(37,99,235,.45);">✅ Finaliser la vente</button>' +
        '</div>' +
    '</div>';
    document.body.insertAdjacentHTML('beforeend', html);
    setTimeout(function(){ posCalculateChange(); if (posCurrentClient && posCurrentClient.id) updateClientCreditDisplay(posCurrentClient.id); }, 200);
}

// ==================== CLIENT SEARCH / DROPDOWN ====================
function posSearchClient(query){
    var q = query.toLowerCase().trim();
    posCurrentClient = null;
    var dropdown = document.getElementById('posClientDropdown');
    var clearBtn = document.getElementById('posClientClearBtn');
    if (!q) { posFilteredClients = posAllClients.slice(); if (dropdown) dropdown.style.display = 'none'; if (clearBtn) clearBtn.style.display = 'none'; return; }
    posFilteredClients = posAllClients.filter(function(c){
        return (c.nom||'').toLowerCase().indexOf(q)!==-1 || (c.prenom||'').toLowerCase().indexOf(q)!==-1 || (c.telephone||'').toLowerCase().indexOf(q)!==-1;
    });
    if (posFilteredClients.length === 1) {
        var client = posFilteredClients[0];
        posCurrentClient = { id: client.id, name: client.nom + ' ' + client.prenom };
        var input = document.getElementById('posClientSearchInput'); if (input) input.value = posCurrentClient.name;
        if (dropdown) dropdown.style.display = 'none';
        updateClientCreditDisplay(client.id);
        return;
    }
    if (posFilteredClients.length > 0) renderClientDropdown();
    else if (dropdown) dropdown.style.display = 'none';
}
function renderClientDropdown(){
    var d = document.getElementById('posClientDropdown'); if (!d) return;
    var h = '';
    posFilteredClients.slice(0,20).forEach(function(c){
        h += '<div onclick="posSelectClientFromDropdown(\''+c.id+'\',\''+escapeHtml(c.nom)+' '+escapeHtml(c.prenom)+'\')" style="padding:10px 14px;cursor:pointer;border-bottom:1px solid #F1F5F9;font-size:14px;font-weight:600;">'+escapeHtml(c.nom)+' '+escapeHtml(c.prenom)+' <span style="color:#94A3B8;font-size:12px;">('+(c.telephone||'')+')</span></div>';
    });
    d.innerHTML = h; d.style.display = 'block';
}
function posSelectClientFromDropdown(cid,cn){
    posCurrentClient = { id: cid, name: cn };
    var s = document.getElementById('posClientSearchInput'); if (s) s.value = cn;
    var d = document.getElementById('posClientDropdown'); if (d) d.style.display = 'none';
    updatePaymentButtons(); updateClientCreditDisplay(cid);
}
function updatePaymentButtons(){ /* géré via overlay */ }
function posSetTable(v){ posCurrentTable = v.trim(); }

// ==================== NAVIGATION ÉTAPES ====================
function posNaviguerEtape(etape){ if (etape === 1) posGoToStep1(); else if (etape === 2) posGoToStep2(); }

function posGoToStep2(){
    if (posCart.length === 0) { alert('Panier vide'); return; }
    posMultiCarts[posCurrentCartId] = posCart.slice();
    posSauvegarderDonneesPanier(posCurrentCartId);
    posSaveMultiCarts();
    posStep = 2; window.posStep = 2;
    var st = posCalculateTotal(); var t = st - posDiscountMAD;
    renderPaymentOverlay(t);
}
function posGoToStep1(){
    posStep = 1; window.posStep = 1;
    var ov = document.getElementById('posPaymentOverlay'); if (ov) ov.remove();
    if (isOnPOSPage()) renderPOS();
}

function posSetPaymentMethod(m){
    if((m==='credit'||m==='partiel')&&(!posCurrentClient||!posCurrentClient.id)){ alert('Client requis'); return; }
    posPaymentMethod = m; posAmountGiven = 0;
    var st = posCalculateTotal(); var t = st - posDiscountMAD;
    renderPaymentOverlay(t);
}
function posCalculateChange(){
    var ai = document.getElementById('posAmountGiven');
    var cd = document.getElementById('posChangeDisplay');
    if(!ai||!cd) return;
    var st = posCalculateTotal(); var t = st - posDiscountMAD;
    posAmountGiven = parseFloat(ai.value)||0;
    var c = posAmountGiven - t;
    if(posAmountGiven>0){
        if(c>=0) cd.innerHTML = '<div style="color:#22C55E;">✅ Rendu : '+c.toFixed(2)+' MAD</div>';
        else cd.innerHTML = '<div style="color:#EF4444;">❌ Manquant : '+Math.abs(c).toFixed(2)+' MAD</div>';
    } else cd.innerHTML = '';
}

// ==================== ACTIONS PANIER ====================
function posUpdateDiscountMAD(v){ posDiscountMAD = parseFloat(v)||0; if(posDiscountMAD<0) posDiscountMAD=0; updateCartOnly(); }

function posUpdateQty(i,ch){
    var it = posCart[i]; if(!it) return;
    var p = posProductsList.find(function(x){ return x.id===it.id; });
    var nq = it.quantite + ch;
    if (nq <= 0) posCart.splice(i,1);
    else {
        if (p && p.stock!==undefined && nq>p.stock) { alert('Max: '+p.stock); return; }
        it.quantite = nq;
    }
    updateCartOnly();
    posMultiCarts[posCurrentCartId] = posCart.slice();
    posSauvegarderDonneesPanier(posCurrentCartId);
    posSaveMultiCarts();
}
function posUpdateQtyInput(index, value){
    var it = posCart[index]; if (!it) return;
    var newQty = parseInt(value, 10);
    if (isNaN(newQty) || newQty < 1) return;
    var p = posProductsList.find(function(x) { return x.id === it.id; });
    if (p && p.stock !== undefined && newQty > p.stock) { alert('Stock max: ' + p.stock); return; }
    it.quantite = newQty;
    updateCartOnly();
    posMultiCarts[posCurrentCartId] = posCart.slice();
    posSauvegarderDonneesPanier(posCurrentCartId);
    posSaveMultiCarts();
}
function posRemoveItem(i){
    posCart.splice(i,1);
    updateCartOnly();
    posMultiCarts[posCurrentCartId] = posCart.slice();
    posSauvegarderDonneesPanier(posCurrentCartId);
    posSaveMultiCarts();
}
function posCalculateTotal(){ var t = 0; for(var i=0;i<posCart.length;i++) t += posCart[i].prixUnitaire * posCart[i].quantite; return t; }
function posResetCart() {
    posCart = []; window.posCart = posCart;
    posMultiCarts[posCurrentCartId] = [];
    posDiscountMAD = 0; posAmountGiven = 0;
    posCurrentClient = null; posCurrentTable = '';
    posPaymentMethod = 'espece';
    delete window.posCommandeId; delete window.posVenteId;
    localStorage.removeItem('posSavedState');
    posSauvegarderDonneesPanier(posCurrentCartId);
    posSaveMultiCarts();
    updateCartOnly();
}

// ==================== FINALISATION VENTE (transaction Firestore — inchangée dans la logique) ====================
async function posFinalizeSale(){
    if(posCart.length === 0){ alert('❌ Le panier est vide.'); return; }
    if(isFinalizing) return;
    var st = posCalculateTotal(), t = st - posDiscountMAD;
    if(!posCurrentClient && !posCurrentTable){ posCurrentClient = { id: null, name: 'Passager' }; }
    if((posPaymentMethod==='credit'||posPaymentMethod==='partiel') && !posCurrentClient){ alert('Client requis.'); return; }
    if(posPaymentMethod==='espece' || posPaymentMethod==='partiel'){
        var amountInput = document.getElementById('posAmountGiven');
        var givenAmount = parseFloat(amountInput ? amountInput.value : 0) || 0;
        if (givenAmount <= 0) { posAmountGiven = t; if (amountInput) amountInput.value = t.toFixed(2); }
        else posAmountGiven = givenAmount;
        if(posPaymentMethod==='espece' && posAmountGiven < t){ alert('Montant insuffisant.'); return; }
    }

    isFinalizing = true;
    var vendeur = (document.getElementById('posVendeur')?.value || '').trim() || (window.currentUserData ? window.currentUserData.userData.prenom+' '+window.currentUserData.userData.nom : '');

    try {
        var fn = getNextFactureNum();
        var remaining = 0, paid = true, statutPaiement = 'payé', change = 0;
        if(posPaymentMethod==='credit'){ paid=false; remaining=t; statutPaiement='crédit'; }
        else if(posPaymentMethod==='partiel'){ remaining = t - posAmountGiven; paid=false; statutPaiement='partiel'; change = Math.max(0, posAmountGiven - t); }
        else change = posAmountGiven - t;
        if(posCurrentTable && !posCurrentClient){ paid=false; statutPaiement='en_attente'; remaining=t; }

        var profitTotal = 0;
        var itemsDetail = posCart.map(function(it){
            var pa = it.prixAchat || 0, pvn = it.prixVente || 0, pp = it.prixPromo || 0, pvr = pp>0?pp:pvn, prof = (pvr-pa)*it.quantite;
            profitTotal += prof;
            return { id: it.id, nom: it.nom, quantite: it.quantite, prixVente: pvr, prixAchat: pa, prixPromo: pp, profit: prof, sauces: [], interdits: it.interdits||[], epice: it.epice||'Normal', sel: it.sel||'Normal', ingredientsExclus: it.ingredientsExclus||[], ingredientsUtilises: it.ingredientsAvecQuantite||[] };
        });

        var sd = {
            factureNum: fn, items: itemsDetail, subtotal: st, discountMAD: posDiscountMAD, total: t,
            clientId: posCurrentClient ? posCurrentClient.id : null,
            clientName: posCurrentClient ? posCurrentClient.name : 'Passager',
            table: posCurrentTable || null, vendeur: vendeur,
            paymentMethod: posPaymentMethod, statutPaiement: statutPaiement,
            amountGiven: posAmountGiven, change: change, paid: paid,
            remainingAmount: remaining, profitTotal: profitTotal,
            createdAt: (typeof firebase !== 'undefined') ? firebase.firestore.FieldValue.serverTimestamp() : new Date()
        };

        // 🔥 TRANSACTION FIRESTORE (si Firebase disponible)
        if (typeof db !== 'undefined') {
            var venteId = null;
            var updatedProducts = [];
            await db.runTransaction(async function(transaction) {
                var produitsData = [];
                for(var i = 0; i < posCart.length; i++) {
                    var it = posCart[i];
                    if(!it.id || String(it.id).indexOf('custom-') === 0 || String(it.id).indexOf('demo-') === 0) continue;
                    var ref = db.collection('products').doc(it.id);
                    var doc = await transaction.get(ref);
                    if(!doc.exists) throw new Error('Produit introuvable : ' + it.nom);
                    produitsData.push({ doc: doc, it: it, ref: ref });
                }
                for(var j = 0; j < produitsData.length; j++) {
                    var pData = produitsData[j];
                    var stockReel = Number(pData.doc.data().stock) || 0;
                    var qteDemandee = Number(pData.it.quantite) || 0;
                    if(stockReel <= 0) throw new Error('❌ Rupture de stock : "' + pData.it.nom + '"');
                    if(qteDemandee > stockReel) throw new Error('⚠️ Stock insuffisant pour "' + pData.it.nom + '"');
                }
                updatedProducts = [];
                for(var k = 0; k < produitsData.length; k++) {
                    var pd = produitsData[k];
                    var d = pd.doc.data();
                    var stockReel = Number(d.stock) || 0;
                    var qte = Number(pd.it.quantite) || 0;
                    var nouveauStock = Math.max(0, stockReel - qte);
                    var profitLigne = ((pd.it.prixUnitaire||0) - (pd.it.prixAchat||0)) * qte;
                    transaction.update(pd.ref, {
                        stock: nouveauStock,
                        vendues: (Number(d.vendues)||0) + qte,
                        ca: (Number(d.ca)||0) + (pd.it.prixUnitaire * qte),
                        profit: (Number(d.profit)||0) + profitLigne
                    });
                    updatedProducts.push({ id: pd.it.id, stock: nouveauStock });
                }
                var ventesRef = db.collection('ventes').doc();
                venteId = ventesRef.id;
                transaction.set(ventesRef, sd);
                if(!paid) {
                    var creditsRef = db.collection('credits').doc();
                    transaction.set(creditsRef, sd);
                }
                if(window.posCommandeId) transaction.update(db.collection('commandes').doc(window.posCommandeId), { statut:'payé', paidAt: firebase.firestore.FieldValue.serverTimestamp(), factureNum: fn });
                if(window.posVenteId) transaction.update(db.collection('ventes').doc(window.posVenteId), { paid:true, statutPaiement:'payé', remainingAmount:0, paidAt: firebase.firestore.FieldValue.serverTimestamp() });
            });
            if(window.posCommandeId) delete window.posCommandeId;
            if(window.posVenteId) delete window.posVenteId;
            updatedProducts.forEach(function(r){
                var prod = posProductsList.find(function(x){ return x.id === r.id; });
                if (prod) prod.stock = r.stock;
            });
            if(posCurrentClient && posCurrentClient.id && paid) { try { await forceUpdateClient(posCurrentClient.id, t, profitTotal); } catch(e) {} }
            if (posCurrentClient && posCurrentClient.id) clientCreditsCache[posCurrentClient.id] = undefined;
        }

        localStorage.removeItem('posSavedState');
        if (typeof CacheDB !== 'undefined' && CacheDB.sync) setTimeout(function(){ CacheDB.sync().catch(function(){}); }, 500);

        var ov = document.getElementById('posPaymentOverlay'); if (ov) ov.remove();
        posResetCart(); posStep = 1; window.posStep = 1;
        renderPOS();

    } catch(e) {
        alert('❌ Vente bloquée\n\n' + e.message);
    } finally {
        isFinalizing = false;
    }
}

// ==================== COMMANDES TABLES / EN LIGNE (inchangé) ====================
async function posChargerCommandesTables() {
    if (typeof db === 'undefined') return;
    try {
        const snap = await db.collection('commandes').where('statut', '==', 'en_attente').get();
        posCommandesTables = [];
        snap.forEach(d => posCommandesTables.push({ id: d.id, ...d.data() }));
        posCommandesTables.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        posCommandesTablesCount = posCommandesTables.length;
    } catch(e) { posCommandesTablesCount = 0; }
}
async function posChargerCommandesEnLigneCount() {
    if (typeof db === 'undefined') return;
    try {
        const snap = await db.collection('commandes').where('statut', '==', 'en_attente').where('source', '==', 'menu_tactile').get();
        posCommandesEnLigneCount = snap.size;
    } catch(e) { posCommandesEnLigneCount = 0; }
}
function posAfficherCommandesTables() {
    if (typeof openModal !== 'function') return;
    let html = '<div style="max-height:70vh;overflow-y:auto;padding:4px;">';
    if (posCommandesTables.length === 0) {
        html += '<div style="text-align:center;padding:60px 20px;"><i class="fas fa-inbox" style="font-size:3rem;color:#CBD5E1;"></i><p style="margin-top:16px;color:#64748B;">Aucune commande en attente</p></div></div>';
        openModal('🍽️ Commandes Tables (0)', html); return;
    }
    html += '<div style="display:flex;flex-direction:column;gap:12px;">';
    posCommandesTables.forEach(function(cmd) {
        const total = (cmd.total || 0).toFixed(2);
        const table = cmd.table || cmd.clientName || 'N/A';
        const nbItems = (cmd.items || []).length;
        html += '<div style="background:#F8FAFC;border-radius:14px;padding:16px;">';
        html += '<div style="display:flex;justify-content:space-between;margin-bottom:10px;"><div><b>🍽️ Table '+escapeHtml(String(table))+'</b><div style="font-size:12px;color:#94A3B8;">'+nbItems+' article'+(nbItems>1?'s':'')+'</div></div><div style="font-weight:800;color:#2563EB;">'+total+' MAD</div></div>';
        html += '<div style="display:flex;gap:8px;"><button onclick="posPayerCommandeTable(\''+cmd.id+'\')" style="flex:1;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;border:none;border-radius:10px;padding:11px;font-weight:700;cursor:pointer;">Encaisser</button><button onclick="posAnnulerCommandeTable(\''+cmd.id+'\')" style="background:#FEF2F2;color:#DC2626;border:none;border-radius:10px;padding:11px 16px;font-weight:600;cursor:pointer;">✕</button></div>';
        html += '</div>';
    });
    html += '</div></div>';
    openModal('🍽️ Commandes Tables (' + posCommandesTables.length + ')', html);
}
function posPayerCommandeTable(cmdId) {
    const cmd = posCommandesTables.find(c => c.id === cmdId);
    if (!cmd) return;
    if (typeof closeModal === 'function') closeModal();
    posCart = [];
    (cmd.items || []).forEach(function(item) {
        posCart.push({ id: item.id || ('custom-'+Date.now()), nom: item.nom || 'Article', prixUnitaire: item.prixUnitaire || 0, prixAchat: item.prixAchat || 0, prixPromo: item.prixPromo || 0, prixVente: item.prixVente || item.prixUnitaire || 0, quantite: item.quantite || 1, categorie: item.categorie || '', imageBase64: item.imageBase64 || '', sauces: [], interdits: item.interdits || [], epice: item.epice || 'Normal', sel: item.sel || 'Normal' });
    });
    window.posCart = posCart;
    posCurrentTable = String(cmd.table || '');
    posCurrentClient = cmd.clientName && cmd.clientName !== 'Passager' ? { id: cmd.clientId || null, name: cmd.clientName } : null;
    posStep = 2; window.posStep = 2; window.posCommandeId = cmd.id;
    posSaveMultiCarts();
    if (isOnPOSPage()) renderPOS();
    posGoToStep2();
}
async function posAnnulerCommandeTable(cmdId) {
    if (!confirm('⚠️ Annuler cette commande ?')) return;
    try {
        await db.collection('commandes').doc(cmdId).update({ statut: 'annule', annuleeAt: firebase.firestore.FieldValue.serverTimestamp() });
        if (typeof closeModal === 'function') closeModal();
        await posChargerCommandesTables(); await posChargerCommandesEnLigneCount();
        if (isOnPOSPage()) renderPOS();
    } catch(e) { alert('Erreur: '+e.message); }
}
function posStartCommandesListener() {
    if (typeof db === 'undefined') return;
    if (window._posCommandesListener) window._posCommandesListener();
    try {
        window._posCommandesListener = db.collection('commandes').where('statut', '==', 'en_attente').onSnapshot(function(snap) {
            posCommandesTablesCount = snap.size;
            posCommandesTables = [];
            snap.forEach(d => posCommandesTables.push({ id: d.id, ...d.data() }));
            posCommandesEnLigneCount = posCommandesTables.filter(c => c.source === 'menu_tactile').length;
            var tb = document.getElementById('posTablesBtn'); if (tb) { var b = tb.querySelector('span'); if (b) b.textContent = posCommandesTablesCount; }
            var eb = document.getElementById('posEnLigneBtn'); if (eb) { var b2 = eb.querySelector('span'); if (b2) b2.textContent = posCommandesEnLigneCount; }
        }, function(err){ console.warn('listener:', err); });
    } catch(e) {}
}

// ==================== CLIENT / VOCALE / DIVERS ====================
function posToggleVoiceSearch(){ if (typeof window.toggleVoiceSearch === 'function') window.toggleVoiceSearch(); }
function updateClearButtonVisibility(){
    var i = document.getElementById('posSearchInput');
    var b = document.getElementById('posSearchClearBtn');
    if (i && b) b.style.display = (i.value && i.value.length>0) ? 'inline-flex' : 'none';
}
function posAjouterNouveauClient(){
    if (typeof openModal !== 'function') { alert('Formulaire client indisponible'); return; }
    var html = '<div style="padding:10px;display:grid;gap:12px;">' +
        '<input id="posNewClientPrenom" placeholder="Prénom *" style="padding:12px;border:none;background:#F3F7FF;border-radius:10px;font-size:15px;">' +
        '<input id="posNewClientNom" placeholder="Nom *" style="padding:12px;border:none;background:#F3F7FF;border-radius:10px;font-size:15px;">' +
        '<input id="posNewClientTelephone" placeholder="Téléphone" style="padding:12px;border:none;background:#F3F7FF;border-radius:10px;font-size:15px;">' +
        '<div style="display:flex;gap:10px;justify-content:flex-end;"><button onclick="closeModal()" style="padding:12px 22px;border:none;border-radius:10px;background:#F1F5F9;cursor:pointer;">Annuler</button><button id="posConfirmNewClientBtn" onclick="posConfirmerAjoutClient()" style="padding:12px 24px;border:none;border-radius:10px;background:#2563EB;color:#fff;cursor:pointer;font-weight:700;">Ajouter</button></div></div>';
    openModal('➕ Nouveau client', html);
}
async function posConfirmerAjoutClient(){
    var p = document.getElementById('posNewClientPrenom')?.value.trim() || '';
    var n = document.getElementById('posNewClientNom')?.value.trim() || '';
    var tel = document.getElementById('posNewClientTelephone')?.value.trim() || '';
    if (!p || !n) { alert('Prénom et nom requis'); return; }
    try {
        var ref = await db.collection('clients').add({ nom:n, prenom:p, telephone:tel, ca:0, profit:0, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
        var cli = { id: ref.id, nom:n, prenom:p, telephone:tel };
        posAllClients.push(cli); posFilteredClients.push(cli);
        posCurrentClient = { id: ref.id, name: n+' '+p };
        if (typeof closeModal === 'function') closeModal();
        var inp = document.getElementById('posClientSearchInput'); if (inp) inp.value = posCurrentClient.name;
        updateClientCreditDisplay(ref.id);
    } catch(e){ alert('Erreur: '+e.message); }
}

function posOuvrirCommandeVocaleGemini(){ if (typeof window.ouvrirCommandeVocaleGemini === 'function') window.ouvrirCommandeVocaleGemini(); else alert('Gemini non disponible'); }

// ==================== STYLES COMPLÉMENTAIRES (scrollbars, hover, responsive) ====================
(function injectPosStyles(){
    if (document.getElementById('pos-ref-styles')) return;
    var s = document.createElement('style');
    s.id = 'pos-ref-styles';
    s.textContent = `
        .pos-product-card:hover { transform: translateY(-4px) !important; box-shadow: 0 14px 28px rgba(37,99,235,.20) !important; }
        .pos-product-card:active { transform: scale(.98) !important; }
        .pos-products-grid::-webkit-scrollbar, .pos-cart-items::-webkit-scrollbar { width: 8px; }
        .pos-products-grid::-webkit-scrollbar-thumb, .pos-cart-items::-webkit-scrollbar-thumb { background: #BFDBFE; border-radius: 4px; }
        .pos-cart-item { transition: box-shadow .2s ease, transform .2s ease; }
        .pos-cart-item:hover { box-shadow: 0 6px 18px rgba(37,99,235,.18) !important; }
        @media (max-width: 1200px) {
            .pos-row { grid-template-columns: minmax(0,1fr) 360px !important; }
        }
        @media (max-width: 900px) {
            .pos-row { grid-template-columns: 1fr !important; }
            .pos-products-grid { grid-template-columns: repeat(3, minmax(0,1fr)) !important; }
            #posCartPanel, .pos-products-panel { min-height: auto !important; max-height: none !important; }
        }
        @media (max-width: 600px) {
            .pos-products-grid { grid-template-columns: repeat(2, minmax(0,1fr)) !important; gap: 10px !important; }
            .pos-container { padding: 12px !important; }
        }
    `;
    document.head.appendChild(s);
})();

// ==================== BOUTON FLÈCHE ↑ FIXE (conservé) ====================
(function posScrollTopButtonFixed() {
    var BTN_ID = 'posScrollTopFixedBtn';
    if (document.getElementById(BTN_ID)) return;
    var btn = document.createElement('button');
    btn.id = BTN_ID;
    btn.type = 'button';
    btn.innerHTML = '<i class="fas fa-arrow-up"></i>';
    btn.style.cssText = 'position:fixed;top:12px;right:12px;width:48px;height:48px;border-radius:50%;background:linear-gradient(135deg,#3B82F6,#1D4ED8);color:#fff;border:2px solid #fff;font-size:18px;cursor:pointer;display:none;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(37,99,235,.5);z-index:99999;';
    document.body.appendChild(btn);
    window.addEventListener('scroll', function(){ btn.style.display = (window.scrollY > 200) ? 'flex' : 'none'; }, {passive:true});
    btn.addEventListener('click', function(){ window.scrollTo({top:0,behavior:'smooth'}); var dc=document.getElementById('dynamicContent'); if(dc) dc.scrollTop=0; });
})();

// ==================== EXPORTS WINDOW ====================
window.posCart = posCart;
window.posStep = posStep;
window.posProductsList = posProductsList;
window.posAllClients = posAllClients;
window.posCurrentClient = posCurrentClient;
window.posCurrentTable = posCurrentTable;
window.posDiscountMAD = posDiscountMAD;
window.posAmountGiven = posAmountGiven;
window.posPaymentMethod = posPaymentMethod;
window.posResetCart = posResetCart;
window.posAddToCartOrOpenOptions = posAddToCartOrOpenOptions;
window.posSetPaymentMethod = posSetPaymentMethod;
window.posCalculateTotal = posCalculateTotal;
window.posFinalizeSale = posFinalizeSale;
window.posGoToStep2 = posGoToStep2;
window.posGoToStep1 = posGoToStep1;
window.posSearchProducts = posSearchProducts;
window.clearPosSearch = clearPosSearch;
window.clearClientSearch = clearClientSearch;
window.updateClearButtonVisibility = updateClearButtonVisibility;
window.updateCartOnly = updateCartOnly;
window.renderPOS = renderPOS;
window.updatePaymentButtons = updatePaymentButtons;
window.loadMoreProducts = loadMoreProducts;
window.loadClientCredits = loadClientCredits;
window.updateClientCreditDisplay = updateClientCreditDisplay;
window.posCalculateChange = posCalculateChange;
window.posNaviguerEtape = posNaviguerEtape;
window.buildFullPOS = buildFullPOS;
window.decrementerIngredientsStock = decrementerIngredientsStock;
window.afficherCategories = afficherCategories;
window.selectionnerCategorie = selectionnerCategorie;
window.retournerCategories = retournerCategories;
window.posFilterCategory = posFilterCategory;
window.posUpdateDiscountMAD = posUpdateDiscountMAD;
window.posUpdateQty = posUpdateQty;
window.posUpdateQtyInput = posUpdateQtyInput;
window.posRemoveItem = posRemoveItem;
window.posToggleIngredientQty = posToggleIngredientQty;
window.posConfirmOptions = posConfirmOptions;
window.posOpenOptionsModal = posOpenOptionsModal;
window.posSearchClient = posSearchClient;
window.posSelectClientFromDropdown = posSelectClientFromDropdown;
window.posSetTable = posSetTable;
window.posAjouterNouveauClient = posAjouterNouveauClient;
window.posConfirmerAjoutClient = posConfirmerAjoutClient;
window.posToggleVoiceSearch = posToggleVoiceSearch;
window.posOuvrirCommandeVocaleGemini = posOuvrirCommandeVocaleGemini;
window.posChargerCommandesTables = posChargerCommandesTables;
window.posChargerCommandesEnLigneCount = posChargerCommandesEnLigneCount;
window.posAfficherCommandesTables = posAfficherCommandesTables;
window.posPayerCommandeTable = posPayerCommandeTable;
window.posAnnulerCommandeTable = posAnnulerCommandeTable;
window.posStartCommandesListener = posStartCommandesListener;
window.posMultiCarts = posMultiCarts;
window.posCurrentCartId = posCurrentCartId;
window.posMultiCartCounter = posMultiCartCounter;
window.posMultiPaniersData = posMultiPaniersData;
window.MAX_PANIERS = MAX_PANIERS;
window.posLoadMultiCarts = posLoadMultiCarts;
window.posSaveMultiCarts = posSaveMultiCarts;
window.posCreateNewCart = posCreateNewCart;
window.posSwitchToCart = posSwitchToCart;
window.posDeleteCart = posDeleteCart;
window.posResetAllCarts = posResetAllCarts;
window.posGetTotalAllCarts = posGetTotalAllCarts;
window.posSauvegarderDonneesPanier = posSauvegarderDonneesPanier;
window.posRestaurerDonneesPanier = posRestaurerDonneesPanier;
window.posChargerToutesDonneesPaniers = posChargerToutesDonneesPaniers;
window.forceUpdateClient = forceUpdateClient;
window.loadPosPage = loadPosPage;
window.scrollToCart = scrollToCart;

console.log('🚀 E-SOLUTION POS — Version UI fidèle à l\'image + logique V9 conservée');
