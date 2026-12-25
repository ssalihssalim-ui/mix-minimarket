// ==================== POS.JS - E-SOLUTION (VERSION COMPLÈTE AVEC MODE CATÉGORIES) ====================
// 🆕 v21 : Boutons Tables/En ligne AVANT steps + barre steps conteneur unique + badges propres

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
var posToolsVisible = true;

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

async function forceUpdateClient(clientId, total, profitTotal) {
try {
console.log('🔥 FORCE UPDATE CLIENT:', clientId);
console.log(' - CA à ajouter:', total);
console.log(' - Profit à ajouter:', profitTotal);
if (!clientId) { console.warn('⚠️ Client ID manquant'); return false; }
const docRef = db.collection('clients').doc(clientId);
const doc = await docRef.get();
if (!doc.exists) { console.error('❌ Client non trouvé:', clientId); return false; }
const data = doc.data();
const ancienCA = data.ca || 0;
const ancienProfit = data.profit || 0;
const nouveauCA = ancienCA + total;
const nouveauProfit = ancienProfit + profitTotal;
console.log(' - Ancien CA:', ancienCA, '→ Nouveau CA:', nouveauCA);
console.log(' - Ancien Profit:', ancienProfit, '→ Nouveau Profit:', nouveauProfit);
await docRef.update({ ca: nouveauCA, profit: nouveauProfit, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
console.log('✅ Firestore mis à jour');
const updatedData = { ...data, ca: nouveauCA, profit: nouveauProfit, updatedAt: new Date() };
await CacheDB.set('clients', clientId, updatedData);
console.log('✅ Cache mis à jour');
const clientIndex = posAllClients.findIndex(c => c.id === clientId);
if (clientIndex !== -1) { posAllClients[clientIndex].ca = nouveauCA; posAllClients[clientIndex].profit = nouveauProfit; }
const filteredIndex = posFilteredClients.findIndex(c => c.id === clientId);
if (filteredIndex !== -1) { posFilteredClients[filteredIndex].ca = nouveauCA; posFilteredClients[filteredIndex].profit = nouveauProfit; }
if (posCurrentClient && posCurrentClient.id === clientId) { posCurrentClient.ca = nouveauCA; posCurrentClient.profit = nouveauProfit; }
if (window.allClientsData) {
const adminIndex = window.allClientsData.findIndex(c => c.id === clientId);
if (adminIndex !== -1) { window.allClientsData[adminIndex].ca = nouveauCA; window.allClientsData[adminIndex].profit = nouveauProfit; }
}
return true;
} catch(e) { console.error('❌ Erreur forceUpdateClient:', e); return false; }
}

function escapeHtml(str) { if(!str) return ''; return str.replace(/[&<>]/g,function(m){ if(m==='&') return '&amp;'; if(m==='<') return '&lt;'; if(m==='>') return '&gt;'; return m; }); }
function toDate(val) { if(!val) return null; if(val.toDate) return val.toDate(); if(val.seconds) return new Date(val.seconds*1000); if(typeof val==='string') return new Date(val); if(val instanceof Date) return val; return null; }

function buildProductIndex() { if(productIndexBuilt) return; productNameIndex={}; posProductsList.forEach(function(p){ if(!p.nom) return; p.nom.toLowerCase().split(' ').forEach(function(w){ if(w.length<2) return; if(!productNameIndex[w]) productNameIndex[w]=[]; productNameIndex[w].push(p); }); }); productIndexBuilt=true; }
function fastSearch(query) { if(!query) return posProductsList; buildProductIndex(); var words=query.toLowerCase().split(' '),results=[],seen={}; words.forEach(function(w){ if(w.length<2) return; (productNameIndex[w]||[]).forEach(function(p){ if(!seen[p.id]){ seen[p.id]=true; results.push(p); } }); }); if(results.length===0) return posProductsList.filter(function(p){ return (p.nom||'').toLowerCase().indexOf(query)!==-1||(p.categorie||'').toLowerCase().indexOf(query)!==-1||(p.description||'').toLowerCase().indexOf(query)!==-1; }); return results; }
function posEnrichirItemsAvecPrixAchat(items){ return items.map(function(item){ var produit=posProductsList.find(function(p){ return p.id===item.id; }); var prixAchat=(produit&&produit.prixAchat!=null)?produit.prixAchat:(item.prixAchat||0); return Object.assign({},item,{prixAchat:prixAchat}); }); }
function isOnPOSPage(){ var pt=document.getElementById('pageTitle')?.textContent||''; return pt==='POS'||pt==='Dashboard'; }

function setStaticBackButtonVisibility(visible) { var btn = document.getElementById('posStaticBackBtn'); if (btn) { btn.style.display = visible ? 'block' : 'none'; } }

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
    if (availableNumber > MAX_PANIERS) { alert('⚠️ Tous les numéros de paniers (1 à ' + MAX_PANIERS + ') sont utilisés.'); return null; }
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
        if (c) buildFullPOS(c); else renderPOS();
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
        if (c) buildFullPOS(c); else renderPOS();
        setTimeout(function() {
            if (posCurrentClient && posCurrentClient.name) { var ci = document.getElementById('posClientSearchInput'); if (ci) ci.value = posCurrentClient.name; }
            if (posCurrentTable) { var ti = document.getElementById('posTableNum'); if (ti) ti.value = posCurrentTable; }
            if (posAmountGiven > 0) { var ai = document.getElementById('posAmountGiven'); if (ai) ai.value = posAmountGiven.toFixed(2); }
            if (posCurrentClient && posCurrentClient.id) updateClientCreditDisplay(posCurrentClient.id);
            updatePaymentButtons();
            if (posStep === 2) posCalculateChange();
        }, 100);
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

async function preloadPosData() {
if (typeof CacheDB === 'undefined') return;
try {
await Promise.allSettled([
CacheDB.getAll('categories'), CacheDB.getAll('products'),
CacheDB.getAll('clients'), CacheDB.getAll('stock')
]);
} catch(e) {}
}
preloadPosData();

function posToggleTools() {
    posToolsVisible = true;
    var toolsContainer = document.getElementById('posToolsContainer');
    if (toolsContainer) toolsContainer.style.display = 'flex';
}

function applyDynamicContentScroll() {
var container = document.getElementById('dynamicContent');
if (container) {
container.style.overflowY = 'auto';
container.style.overflowX = 'hidden';
container.style.height = '100vh';
container.style.maxHeight = '100vh';
container.style.paddingBottom = '20px';
container.style.position = 'relative';
}
}

async function loadClientCredits(clientId) {
    if (!clientId) return 0;
    if (clientCreditsCache[clientId] !== undefined) return clientCreditsCache[clientId];
    try {
        const snapshot = await db.collection('credits').where('clientId', '==', clientId).where('paid', '==', false).get();
        let total = 0;
        snapshot.forEach(doc => { const data = doc.data(); total += data.remainingAmount || data.total || 0; });
        clientCreditsCache[clientId] = total;
        return total;
    } catch(e) { console.warn('Erreur chargement crédits client:', e); return 0; }
}

async function updateClientCreditDisplay(clientId) {
var displayEl = document.getElementById('clientCreditDisplay');
if (!displayEl) return;
if (!clientId) { displayEl.textContent = ''; displayEl.style.display = 'none'; displayEl.onclick = null; return; }
var total = await loadClientCredits(clientId);
if (total > 0) {
displayEl.textContent = '💳 Crédit: ' + total.toFixed(2) + ' MAD (cliquez pour voir)';
displayEl.style.display = 'block';
displayEl.style.color = '#ef4444';
displayEl.style.fontWeight = '700';
displayEl.style.fontSize = '28px';
displayEl.style.cursor = 'pointer';
displayEl.style.textDecoration = 'underline';
displayEl.style.textDecorationStyle = 'dotted';
displayEl.onclick = function() {
var posState = { cart: posCart, step: posStep, client: posCurrentClient, table: posCurrentTable, paymentMethod: posPaymentMethod, discountMAD: posDiscountMAD, amountGiven: posAmountGiven, timestamp: Date.now() };
localStorage.setItem('posSavedState', JSON.stringify(posState));
var clientName = posCurrentClient ? posCurrentClient.name : '';
var clientId = posCurrentClient ? posCurrentClient.id : '';
localStorage.setItem('posSelectedCreditClientId', clientId);
localStorage.setItem('posSelectedCreditClientName', clientName);
navigateTo('credits');
};
} else {
displayEl.textContent = '✅ Aucun crédit';
displayEl.style.display = 'block';
displayEl.style.color = '#14B8A6';
displayEl.style.fontWeight = '700';
displayEl.style.fontSize = '28px';
displayEl.style.cursor = 'default';
displayEl.style.textDecoration = 'none';
displayEl.onclick = null;
}
}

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
posSearchQuery=''; productIndexBuilt=false; posProductOffset=0; posToolsVisible=true;
posCategoriesList=[]; posProductsList=[]; posAllClients=[]; posFilteredClients=[];
c.innerHTML='<div style="text-align:center;padding:60px;"><i class="fas fa-spinner fa-spin" style="font-size:2.5rem;color:#14B8A6;"></i><p style="margin-top:15px;color:#64748b;">Chargement du POS...</p></div>';
setStaticBackButtonVisibility(false);
if (shouldRestore) localStorage.removeItem('posSavedState');

try {
let [cc, cp, cl] = await Promise.all([CacheDB.getAll('categories'), CacheDB.getAll('products'), CacheDB.getAll('clients')]);
if (cc.length) posCategoriesList = cc.map(x => ({ id: x.id, nom: x.nom, imageBase64: x.imageBase64, recette: x.recette || false, ordre: x.ordre || 0 }));
if (cp.length) { posProductsList = cp.filter(x => x.disponible !== false).map(x => ({ ...x, description: x.description || '' })); productIndexBuilt = false; }
if (cl.length) { posAllClients = cl.map(x => ({ id: x.id, nom: x.nom, prenom: x.prenom, telephone: x.telephone, description: x.description || '' })); posFilteredClients = [...posAllClients]; }
if (isOnPOSPage()) renderPOS();
if (typeof window.buildClientIndex === 'function') window.buildClientIndex();
if (typeof window.buildProductIndex === 'function') window.buildProductIndex();
} catch(e) { console.error(e); }

setTimeout(async function(){
try{
const [cs, ps, cl] = await Promise.all([db.collection('categories').get(), db.collection('products').get(), db.collection('clients').limit(500).get()]);
posCategoriesList=[]; cs.forEach(d=>{ let cat={id:d.id,nom:d.data().nom,imageBase64:d.data().imageBase64,recette:d.data().recette||false,ordre:d.data().ordre||0}; posCategoriesList.push(cat); CacheDB.set('categories',d.id,cat); });
posProductsList=[]; ps.forEach(d=>{ let dd=d.data(); if(dd.disponible!==false){ let prod={id:d.id,nom:dd.nom||'',description:dd.description||'',prixVente:dd.prixVente||0,prixPromo:dd.prixPromo||0,prixAchat:dd.prixAchat||0,stock:dd.stock,categorie:dd.categorie||'',categories:dd.categories||[],imageBase64:dd.imageBase64||'',favori:dd.favori||false}; posProductsList.push(prod); CacheDB.set('products',d.id,prod); } }); productIndexBuilt=false;
posAllClients=[]; cl.forEach(d=>{ let data=d.data(),cli={id:d.id,nom:data.nom,prenom:data.prenom,telephone:data.telephone,description:data.description||''}; posAllClients.push(cli); CacheDB.set('clients',d.id,cli); }); posFilteredClients=[...posAllClients];
if(isOnPOSPage()) renderPOS();
if (typeof window.buildClientIndex === 'function') window.buildClientIndex();
if (typeof window.buildProductIndex === 'function') window.buildProductIndex();
}catch(e){ console.error(e); }
}, 300);

await posChargerCommandesTables(); await posChargerCommandesEnLigneCount();
var cmdData=localStorage.getItem('posCommandeData'),payData=localStorage.getItem('posPayerVente');
var creditData = localStorage.getItem('posPayerCredit');
if(cmdData){ var cmd=JSON.parse(cmdData); localStorage.removeItem('posCommandeData'); posCart=[]; if(cmd.items){ posEnrichirItemsAvecPrixAchat(cmd.items).forEach(function(item){ posCart.push({id:item.id,nom:item.nom,prixUnitaire:item.prixVente||item.prixUnitaire||0,prixAchat:item.prixAchat||0,prixPromo:item.prixPromo||0,prixVente:item.prixVente||item.prixUnitaire||0,quantite:item.quantite||1,categorie:item.categorie||'',imageBase64:item.imageBase64||'',sauces:item.sauces||[],interdits:item.interdits||[],epice:item.epice||'Normal',sel:item.sel||'Normal'}); }); } window.posCart = posCart; if(cmd.clientId&&cmd.clientName) posCurrentClient={id:cmd.clientId,name:cmd.clientName}; posCurrentTable=cmd.table||''; posStep=2; posDiscountMAD=0; posPaymentMethod='espece'; window.posCommandeId=cmd.commandeId; if(isOnPOSPage()) renderPOS(); return; }
if(payData){ var v=JSON.parse(payData); localStorage.removeItem('posPayerVente'); posCart=[]; if(v.items){ posEnrichirItemsAvecPrixAchat(v.items).forEach(function(item){ posCart.push({id:item.id,nom:item.nom,prixUnitaire:item.prixVente||0,prixAchat:item.prixAchat||0,prixPromo:item.prixPromo||0,prixVente:item.prixVente||0,quantite:item.quantite||1,categorie:'',imageBase64:'',sauces:item.sauces||[],interdits:item.interdits||[],epice:item.epice||'Normal',sel:item.sel||'Normal'}); }); } window.posCart = posCart; if(v.clientId&&v.clientName) posCurrentClient={id:v.clientId,name:v.clientName}; posCurrentTable=v.table||''; posStep=2; posDiscountMAD=0; posPaymentMethod='espece'; window.posVenteId=v.venteId; if(isOnPOSPage()) renderPOS(); return; }
if(creditData){
try {
var data = JSON.parse(creditData);
localStorage.removeItem('posPayerCredit');
posCart = []; window.posCart = posCart;
if (data.clientName) { posCurrentClient = { id: data.clientId, name: data.clientName }; }
if (data.items && data.items.length > 0) {
data.items.forEach(function(item) { posCart.push({id: item.id || 'credit-' + Date.now(),nom: item.nom || item.name || 'Produit',prixUnitaire: item.prixVente || item.price || 0,quantite: item.quantite || 1,prixAchat: item.prixAchat || 0,prixPromo: item.prixPromo || 0,prixVente: item.prixVente || item.price || 0,categorie: item.categorie || '',imageBase64: item.imageBase64 || '',sauces: item.sauces || [],interdits: item.interdits || [],epice: item.epice || 'Normal',sel: item.sel || 'Normal'}); });
}
var total = data.total || 0;
if (total > 0) { posAmountGiven = total; posDiscountMAD = 0; }
posStep = 2; window.posStep = 2; posPaymentMethod = 'espece';
if (typeof window.setVoiceMode === 'function') { window.setVoiceMode('payment', '💳 Paiement crédit', null); }
} catch(e) { console.warn('❌ Erreur chargement crédit:', e); }
}
if(isOnPOSPage()) renderPOS();

if (shouldRestore && posStep === 2) {
setTimeout(function() {
var amountInput = document.getElementById('posAmountGiven');
if (amountInput && posAmountGiven > 0) { amountInput.value = posAmountGiven.toFixed(2); if (typeof posCalculateChange === 'function') posCalculateChange(); }
if (posCurrentClient && posCurrentClient.id) updateClientCreditDisplay(posCurrentClient.id);
if (posCurrentClient && posCurrentClient.name) { var ci = document.getElementById('posClientSearchInput'); if (ci) ci.value = posCurrentClient.name; }
if (typeof window.updatePaymentButtons === 'function') window.updatePaymentButtons();
}, 500);
}

if (posStep === 2 && posAmountGiven > 0) {
setTimeout(function() {
var input = document.getElementById('posAmountGiven');
if (input) { input.value = posAmountGiven.toFixed(2); if (typeof posCalculateChange === 'function') posCalculateChange(); }
if (posCurrentClient && posCurrentClient.id) updateClientCreditDisplay(posCurrentClient.id);
if (posCurrentClient && posCurrentClient.name) { var ci = document.getElementById('posClientSearchInput'); if (ci) ci.value = posCurrentClient.name; }
if (typeof window.updatePaymentButtons === 'function') window.updatePaymentButtons();
}, 500);
}
}

function posSearchProducts(query){
clearTimeout(window._searchTimeout);
window._searchTimeout = setTimeout(function(){
posProductOffset = 0;
posSearchQuery = query.toLowerCase().trim();
if (posViewMode === 'categories' && posSearchQuery.length > 0) { posViewMode = 'products'; posSelectedCategoryForView = null; }
if (posSearchQuery.length > 0 && !posSearchCache[posSearchQuery]) {
    if (typeof fastSearch === 'function') { posSearchCache[posSearchQuery] = fastSearch(posSearchQuery).slice(); }
}
if(isOnPOSPage()) filterProductGrid();
}, 80);
}

function clearPosSearch() {
var input = document.getElementById('posSearchInput');
if (input) {
input.value = ''; posSearchQuery = ''; posProductOffset = 0;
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

function filterProductGrid(){
if(!isOnPOSPage() || posStep !== 1) return;
var grid = document.getElementById('posProductGrid') || document.querySelector('.pos-products-grid');
if(!grid) return;
if (posViewMode === 'categories') { afficherCategories(grid); return; }

var f;
if (posSearchCache[posSearchQuery]) f = posSearchCache[posSearchQuery].slice();
else { f = fastSearch(posSearchQuery); posSearchCache[posSearchQuery] = f.slice(); }

if (posSelectedCategoryForView) {
f = f.filter(function(p) { if (p.categories && p.categories.length > 0) return p.categories.includes(posSelectedCategoryForView); return p.categorie === posSelectedCategoryForView; });
} else if (posSelectedCategory !== 'all') {
f = f.filter(function(p) { if (p.categories && p.categories.length > 0) return p.categories.includes(posSelectedCategory); return p.categorie === posSelectedCategory; });
}

f.sort(function(a,b){ return (a.nom||'').localeCompare(b.nom||''); });

var totalProducts = f.length;
var displayProducts = f.slice(0, posProductOffset + posProductBatchSize);
posHasMoreProducts = (posProductOffset + posProductBatchSize) < totalProducts;

var isMobile = window.innerWidth < 700;
var gridCols = isMobile ? 'repeat(5, 1fr)' : 'repeat(auto-fill, minmax(110px, 1fr))';
grid.style.gridTemplateColumns = gridCols;
grid.style.overflowX = 'hidden';
grid.style.overflowY = 'auto';
grid.style.flexWrap = 'wrap';
grid.style.alignContent = 'start';

var html = '';
html += '<div style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;padding:4px 6px;margin-bottom:4px;background:var(--bg-page);border-radius:8px;">';
html += '<button onclick="retournerCategories()" style="display:flex;align-items:center;gap:6px;background:var(--black);color:var(--white);border:none;border-radius:8px;padding:6px 14px;font-size:0.8rem;font-weight:600;cursor:pointer;"><i class="fas fa-arrow-left"></i> Retour aux catégories</button>';
if (posSelectedCategoryForView) html += '<span style="font-weight:700;font-size:0.9rem;color:#000000;background:#FFFFFF;padding:4px 12px;border-radius:6px;border:1px solid #14B8A6;">📂 ' + escapeHtml(posSelectedCategoryForView) + '</span>';
html += '</div>';

if(totalProducts === 0){
html += '<div style="grid-column:1/-1;text-align:center;padding:40px 10px;"><i class="fas fa-search" style="font-size:2.5rem;color:#94a3b8;"></i><p style="color:#94a3b8;margin-top:10px;">Aucun produit dans cette catégorie</p></div>';
} else {
if(posSearchQuery) html += '<div style="grid-column:1/-1;padding:3px 8px;font-size:0.75rem;color:#94a3b8;">' + totalProducts + ' résultat' + (totalProducts>1?'s':'') + '</div>';

for(var j = 0; j < displayProducts.length; j++){
var p = displayProducts[j];
var pr = p.prixPromo && p.prixPromo > 0 ? p.prixPromo : p.prixVente;
var hp = p.prixPromo && p.prixPromo > 0;
var sc = '', stt = '';
if(p.stock !== undefined){
if(p.stock <= 0){ sc = 'pos-out-of-stock'; stt = ' (Rupture)'; }
else if(p.stock <= 5) stt = ' (' + p.stock + ' rest.)';
}

var dn = escapeHtml(p.nom);
if(posSearchQuery) dn = dn.replace(new RegExp('(' + posSearchQuery.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + ')','gi'), '<mark style="background:#fef3c7;border-radius:3px;color:#111827;">$1</mark>');

var isMobileCard = window.innerWidth < 700;
var cardStyle = isMobileCard ?
'padding:4px 2px;min-height:110px;max-height:140px;aspect-ratio:1/1;border-radius:6px;border-width:1px;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;' :
'padding:6px 8px;min-height:150px;max-height:190px;aspect-ratio:1/1;border-radius:8px;border-width:2px;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;';
var imgStyle = isMobileCard ?
'height:55px;width:55px;margin-bottom:4px;border-radius:6px;overflow:hidden;flex-shrink:0;background:var(--gray-200);display:flex;align-items:center;justify-content:center;' :
'height:75px;width:75px;margin-bottom:6px;border-radius:8px;overflow:hidden;flex-shrink:0;background:var(--gray-200);display:flex;align-items:center;justify-content:center;';
var nameStyle = isMobileCard ?
'font-size:9px !important;font-weight:600 !important;line-height:1.3;text-align:center;overflow:hidden;text-overflow:ellipsis;max-width:100%;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;color:var(--text-primary);margin:1px 0;' :
'font-size:0.75rem !important;font-weight:600 !important;line-height:1.3;text-align:center;overflow:hidden;text-overflow:ellipsis;max-width:100%;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;color:var(--text-primary);margin:2px 0;';
var priceStyle = isMobileCard ?
'font-size:10px !important;font-weight:700 !important;color:var(--text-primary);' :
'font-size:0.8rem !important;font-weight:700 !important;color:var(--text-primary);';

var imgContent = '';
if (p.imageBase64) imgContent = '<img src="' + escapeHtml(p.imageBase64) + '" loading="lazy" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:6px;">';
else imgContent = '<i class="fas fa-box" style="' + (isMobileCard ? 'font-size:18px;color:var(--text-muted);' : 'font-size:26px;color:var(--text-muted);') + '"></i>';

html += '<div class="pos-product-card ' + sc + '" style="' + cardStyle + 'content-visibility:auto;contain-intrinsic-size:150px 150px;" onclick="posAddToCartOrOpenOptions(\'' + p.id + '\')">' +
'<div class="pos-product-img" style="' + imgStyle + '">' + imgContent + '</div>' +
'<div class="pos-product-info" style="display:flex;flex-direction:column;align-items:center;width:100%;flex:1;justify-content:center;overflow:hidden;min-height:0;">' +
'<span class="pos-product-name" style="' + nameStyle + '">' + dn + stt + '</span>' +
'<span class="pos-product-price" style="' + priceStyle + '">' +
(hp ? '<span class="pos-old-price" style="' + (isMobileCard ? 'font-size:7px;' : 'font-size:0.6rem;') + 'text-decoration:line-through;color:var(--text-muted);">' + p.prixVente.toFixed(2) + '</span> <span class="pos-promo-price" style="' + (isMobileCard ? 'font-size:10px;color:var(--danger);' : 'font-size:0.8rem;color:var(--danger);') + '">' + pr.toFixed(2) + ' MAD</span>' : pr.toFixed(2) + ' MAD') +
'</span></div></div>';
}

if(posHasMoreProducts) html += '<div style="grid-column:1/-1;text-align:center;padding:10px;"><button class="btn-add" onclick="loadMoreProducts()" style="font-size:0.8rem;">Afficher plus (' + (totalProducts - displayProducts.length) + ' produits restants)</button></div>';
}
grid.innerHTML = html;
updateClearButtonVisibility();
}

function afficherCategories(grid) {
var isMobile = window.innerWidth < 700;
var isTablette = window.innerWidth >= 700 && window.innerWidth <= 1024;
var isPC = window.innerWidth > 1024;

var gridCols = isMobile ? 'repeat(3, 1fr)' : (isTablette ? 'repeat(3, 1fr)' : 'repeat(5, 1fr)');
grid.style.gridTemplateColumns = gridCols;
grid.style.overflowX = 'hidden';
grid.style.overflowY = 'auto';
grid.style.flexWrap = 'wrap';
grid.style.alignContent = 'start';

var html = '';
html += '<div style="grid-column:1/-1;padding:6px 8px;font-size:0.9rem;font-weight:700;color:var(--text-primary);">📂 Choisissez une catégorie</div>';

if (posCategoriesList.length === 0) {
html += '<div style="grid-column:1/-1;text-align:center;padding:40px 10px;"><i class="fas fa-folder-open" style="font-size:2.5rem;color:#94a3b8;"></i><p style="color:#94a3b8;margin-top:10px;">Aucune catégorie disponible</p></div>';
} else {
var sortedCategories = posCategoriesList.slice().sort(function(a, b) {
var ordreA = (a.ordre !== undefined && a.ordre !== null) ? parseInt(a.ordre) : 9999;
var ordreB = (b.ordre !== undefined && b.ordre !== null) ? parseInt(b.ordre) : 9999;
if (ordreA !== ordreB) return ordreA - ordreB;
return (a.nom || '').localeCompare(b.nom || '');
});

var imgSize, cardMinHeight, cardMaxHeight, folderSize, nameSize, countSize;

if (isPC) { imgSize = '140px'; cardMinHeight = '160px'; cardMaxHeight = '200px'; folderSize = '65px'; nameSize = '16px'; countSize = '12px'; }
else if (isTablette) { imgSize = '130px'; cardMinHeight = '150px'; cardMaxHeight = '180px'; folderSize = '60px'; nameSize = '13px'; countSize = '10px'; }
else { imgSize = '45px'; cardMinHeight = '65px'; cardMaxHeight = '80px'; folderSize = '20px'; nameSize = '8px'; countSize = '7px'; }

if (window.innerWidth < 400) { imgSize = '35px'; cardMinHeight = '50px'; cardMaxHeight = '65px'; folderSize = '16px'; nameSize = '7px'; countSize = '6px'; }

for (var i = 0; i < sortedCategories.length; i++) {
var cat = sortedCategories[i];
var count = posProductsList.filter(function(p) { if (p.categories && p.categories.length > 0) return p.categories.includes(cat.nom); return p.categorie === cat.nom; }).length;

var imgContent = '';
if (cat.imageBase64) imgContent = '<img src="' + escapeHtml(cat.imageBase64) + '" loading="lazy" alt="' + escapeHtml(cat.nom) + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">';
else imgContent = '<i class="fas fa-folder" style="font-size:' + folderSize + ';color:var(--accent);"></i>';

var cardStyle = 'min-height:' + cardMinHeight + ';max-height:' + cardMaxHeight + ';padding:8px 4px;border-radius:10px;border:2px solid transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;background:#FFFFFF;cursor:pointer;transition:all 0.2s cubic-bezier(0.4, 0, 0.2, 1);gap:2px;';
var imgStyle = 'width:' + imgSize + ';height:' + imgSize + ';border-radius:50%;overflow:hidden;flex-shrink:0;background:var(--gray-100);display:flex;align-items:center;justify-content:center;margin-bottom:2px;border:2px solid var(--gray-200);';
var nameStyle = 'font-size:' + nameSize + ';font-weight:700;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%;color:#000000;margin-top:2px;line-height:1.2;display:block;';
var countStyle = 'font-size:' + countSize + ';color:var(--text-muted);font-weight:500;display:block;margin-top:0px;';

html += '<div class="pos-category-card" data-cat-name="' + escapeHtml(cat.nom) + '" style="' + cardStyle + '" onclick="selectionnerCategorie(\'' + escapeHtml(cat.nom).replace(/'/g, "\\'") + '\')" onmouseover="if(!this.classList.contains(\'active\')){this.style.borderColor=\'var(--accent)\';this.style.transform=\'translateY(-2px)\';this.style.boxShadow=\'var(--shadow-md)\';}" onmouseout="if(!this.classList.contains(\'active\')){this.style.borderColor=\'transparent\';this.style.transform=\'translateY(0)\';this.style.boxShadow=\'none\';}">' +
'<div style="' + imgStyle + '">' + imgContent + '</div>' +
'<span style="' + nameStyle + '">' + escapeHtml(cat.nom) + '</span>' +
'<span style="' + countStyle + '">' + count + ' produit' + (count > 1 ? 's' : '') + '</span>' +
'</div>';
}
}
grid.innerHTML = html;
}

