// ==================== POS.JS - E-SOLUTION (VERSION COMPLÈTE AVEC MODE CATÉGORIES) ====================
// 🆕 v30 : Cartes produits modernes & responsive (grille 3 col mobile / 4 tablette / auto-fill desktop)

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

// ✅ CORRECTIF 1 : loadClientCredits lit depuis 'ventes' (source de vérité)
async function loadClientCredits(clientId) {
    if (!clientId) return 0;
    if (clientCreditsCache[clientId] !== undefined) return clientCreditsCache[clientId];

    var total = 0;

    try {
        var snapV = await db.collection('ventes')
            .where('clientId', '==', clientId)
            .get();
        snapV.forEach(function(doc) {
            var d = doc.data();
            if (d.paid === true) return;
            var statut = d.statutPaiement || '';
            if (statut === 'payé') return;
            if (statut !== 'crédit' && statut !== 'partiel') return;
            var rest = (d.remainingAmount != null) ? d.remainingAmount : (d.total || 0);
            if (rest > 0.01) total += rest;
        });
    } catch(e) {
        console.warn('⚠️ loadClientCredits (ventes) :', e);
    }

    try {
        var snapC = await db.collection('credits')
            .where('clientId', '==', clientId)
            .where('paid', '==', false)
            .get();
        snapC.forEach(function(doc) {
            var d = doc.data();
            var rest = (d.remainingAmount != null) ? d.remainingAmount : (d.total || 0);
            if (rest > 0.01) {
            }
        });
    } catch(e) {
        console.warn('⚠️ loadClientCredits (credits) :', e);
    }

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

var f = fastSearch(posSearchQuery);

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
var isTablette = window.innerWidth >= 700 && window.innerWidth <= 1024;

var gridCols = isMobile ? 'repeat(3, 1fr)' : (isTablette ? 'repeat(4, 1fr)' : 'repeat(auto-fill, minmax(150px, 1fr))');
var gap = isMobile ? '8px' : '14px';
grid.style.gridTemplateColumns = gridCols;
grid.style.gap = gap;
grid.style.overflowX = 'hidden';
grid.style.overflowY = 'auto';
grid.style.flexWrap = 'wrap';
grid.style.alignContent = 'start';

var html = '';
html += '<div style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;padding:6px 10px;margin-bottom:8px;background:linear-gradient(135deg,#EFF6FF,#DBEAFE);border-radius:12px;gap:8px;flex-wrap:wrap;">';
html += '<button onclick="retournerCategories()" style="display:flex;align-items:center;gap:6px;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;border:none;border-radius:10px;padding:8px 16px;font-size:0.8rem;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(37,99,235,0.35);white-space:nowrap;"><i class="fas fa-arrow-left"></i> Catégories</button>';
if (posSelectedCategoryForView) html += '<span style="font-weight:800;font-size:0.85rem;color:#1D4ED8;background:#FFFFFF;padding:6px 14px;border-radius:10px;border:2px solid #3B82F6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60%;">📂 ' + escapeHtml(posSelectedCategoryForView) + '</span>';
html += '</div>';

if(totalProducts === 0){
html += '<div style="grid-column:1/-1;text-align:center;padding:50px 20px;"><i class="fas fa-search" style="font-size:3rem;color:#CBD5E1;"></i><p style="color:#94a3b8;margin-top:14px;font-size:0.95rem;font-weight:600;">Aucun produit dans cette catégorie</p></div>';
} else {
if(posSearchQuery) html += '<div style="grid-column:1/-1;padding:4px 10px;font-size:0.78rem;color:#64748B;font-weight:600;">' + totalProducts + ' résultat' + (totalProducts>1?'s':'') + '</div>';

for(var j = 0; j < displayProducts.length; j++){
var p = displayProducts[j];
var pr = p.prixPromo && p.prixPromo > 0 ? p.prixPromo : p.prixVente;
var hp = p.prixPromo && p.prixPromo > 0;
var outOfStock = p.stock !== undefined && p.stock <= 0;
var lowStock = p.stock !== undefined && p.stock > 0 && p.stock <= 5;

var dn = escapeHtml(p.nom);
if(posSearchQuery) dn = dn.replace(new RegExp('(' + posSearchQuery.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + ')','gi'), '<mark style="background:#fef3c7;border-radius:3px;color:#111827;">$1</mark>');

var imgSize = isMobile ? '60px' : '85px';
var nameSize = isMobile ? '11px' : '13px';
var priceSize = isMobile ? '12px' : '14px';
var cardPad = isMobile ? '6px 4px' : '10px 8px';

var imgContent = '';
var _imgOk = p.imageBase64 && typeof p.imageBase64 === 'string' && p.imageBase64.indexOf('data:image') === 0;
if (_imgOk) {
    imgContent = '<img src="' + p.imageBase64 + '" loading="lazy" alt="' + escapeHtml(p.nom || '') + '" style="width:100%;height:100%;object-fit:cover;border-radius:12px;">';
} else {
    imgContent = '<i class="fas fa-box" style="font-size:' + (isMobile ? '24px' : '32px') + ';color:#CBD5E1;"></i>';
}

var badgeHTML = '';
if (outOfStock) {
    badgeHTML = '<span style="position:absolute;top:6px;right:6px;background:linear-gradient(135deg,#EF4444,#DC2626);color:#fff;font-size:9px;font-weight:800;padding:3px 7px;border-radius:6px;box-shadow:0 2px 6px rgba(239,68,68,0.45);text-transform:uppercase;letter-spacing:0.3px;">Rupture</span>';
} else if (lowStock) {
    badgeHTML = '<span style="position:absolute;top:6px;right:6px;background:linear-gradient(135deg,#F59E0B,#D97706);color:#fff;font-size:9px;font-weight:800;padding:3px 7px;border-radius:6px;box-shadow:0 2px 6px rgba(245,158,11,0.45);">' + p.stock + ' rest.</span>';
}

var priceHTML = '';
if (hp) {
    priceHTML = '<span style="font-size:10px;text-decoration:line-through;color:#94A3B8;font-weight:600;">' + p.prixVente.toFixed(2) + '</span><span style="font-size:' + priceSize + ';color:#EF4444;font-weight:800;">' + pr.toFixed(2) + ' MAD</span>';
} else {
    priceHTML = '<span style="font-size:' + priceSize + ';color:#2563EB;font-weight:800;">' + pr.toFixed(2) + ' MAD</span>';
}

html += '<div class="pos-product-card ' + (outOfStock ? 'pos-out-of-stock' : '') + '" onclick="posAddToCartOrOpenOptions(\'' + p.id + '\')" style="' +
    'position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;' +
    'background:#FFFFFF;border:1px solid rgba(15,23,42,0.06);border-radius:16px;' +
    'padding:' + cardPad + ';cursor:pointer;transition:all 0.25s cubic-bezier(0.4,0,0.2,1);' +
    'box-shadow:0 2px 8px rgba(15,23,42,0.04);' +
    'overflow:hidden;min-height:' + (isMobile ? '130px' : '170px') + ';' +
    (outOfStock ? 'opacity:0.55;filter:grayscale(0.5);' : '') +
    '">' +
    badgeHTML +
    '<div style="width:' + imgSize + ';height:' + imgSize + ';border-radius:12px;overflow:hidden;background:linear-gradient(135deg,#F1F5F9,#E2E8F0);display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-bottom:' + (isMobile ? '6px' : '8px') + ';box-shadow:inset 0 1px 3px rgba(0,0,0,0.05);">' + imgContent + '</div>' +
    '<div style="font-size:' + nameSize + ';font-weight:700;color:#0F172A;line-height:1.3;text-align:center;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;width:100%;margin-bottom:' + (isMobile ? '4px' : '6px') + ';min-height:' + (isMobile ? '26px' : '32px') + ';">' + dn + '</div>' +
    '<div style="display:flex;flex-direction:column;align-items:center;gap:1px;width:100%;">' + priceHTML + '</div>' +
'</div>';
}

if(posHasMoreProducts) html += '<div style="grid-column:1/-1;text-align:center;padding:14px;"><button class="btn-add" onclick="loadMoreProducts()" style="font-size:0.85rem;padding:10px 24px;border-radius:12px;">Afficher plus (' + (totalProducts - displayProducts.length) + ' restants)</button></div>';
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

function selectionnerCategorie(catName) {
document.querySelectorAll('.pos-category-card').forEach(function(card) {
card.classList.remove('active');
card.style.borderColor = 'transparent';
card.style.transform = 'translateY(0)';
card.style.boxShadow = 'none';
card.style.background = '#FFFFFF';
card.style.color = '#000000';
});

document.querySelectorAll('.pos-category-card').forEach(function(card) {
var nameSpan = card.querySelector('span:first-of-type');
if (nameSpan && nameSpan.textContent.trim() === catName) {
card.classList.add('active');
card.style.borderColor = '#14B8A6';
card.style.background = '#FFFFFF';
card.style.color = '#000000';
card.style.transform = 'translateY(-2px)';
card.style.boxShadow = '0 4px 12px rgba(20,184,166,0.25)';
}
});

posSelectedCategoryForView = catName;
posViewMode = 'products';
posProductOffset = 0;
posSearchQuery = '';
posSelectedCategory = catName;
var searchInput = document.getElementById('posSearchInput'); if (searchInput) searchInput.value = '';
if (isOnPOSPage()) filterProductGrid();
}

function retournerCategories() {
document.querySelectorAll('.pos-category-card').forEach(function(card) {
card.classList.remove('active');
card.style.borderColor = 'transparent';
card.style.transform = 'translateY(0)';
card.style.boxShadow = 'none';
card.style.background = '#FFFFFF';
card.style.color = '#000000';
});
posViewMode = 'categories'; posSelectedCategoryForView = null;
posSelectedCategory = 'all'; posSearchQuery = ''; posProductOffset = 0;
var searchInput = document.getElementById('posSearchInput'); if (searchInput) searchInput.value = '';
if (isOnPOSPage()) filterProductGrid();
}


function posSearchClient(query){
var q = query.toLowerCase().trim();
posCurrentClient = null;
var dropdown = document.getElementById('posClientDropdown');
var clearBtn = document.getElementById('posClientClearBtn');
if (!q) {
posFilteredClients = posAllClients.slice();
if (dropdown) dropdown.style.display = 'none';
document.getElementById('clientCreditDisplay').style.display = 'none';
if (clearBtn) clearBtn.style.display = 'none';
updatePaymentButtons();
if (isOnPOSPage()) renderPOS();
return;
}
if (clearBtn) clearBtn.style.display = 'flex';

if (typeof window.clientSearchCache === 'undefined') window.clientSearchCache = {};
if (window.clientSearchCache[q]) posFilteredClients = window.clientSearchCache[q].slice();
else {
posFilteredClients = posAllClients.filter(function(c){ return (c.nom||'').toLowerCase().indexOf(q)!==-1 || (c.prenom||'').toLowerCase().indexOf(q)!==-1 || (c.telephone||'').toLowerCase().indexOf(q)!==-1 || (c.description||'').toLowerCase().indexOf(q)!==-1; });
var keys = Object.keys(window.clientSearchCache);
if (keys.length > 100) window.clientSearchCache = {};
window.clientSearchCache[q] = posFilteredClients.slice();
}

if (posFilteredClients.length === 1) {
var client = posFilteredClients[0];
posCurrentClient = { id: client.id, name: client.nom + ' ' + client.prenom };
var input = document.getElementById('posClientSearchInput'); if (input) input.value = posCurrentClient.name;
if (dropdown) dropdown.style.display = 'none';
if (clearBtn) clearBtn.style.display = 'flex';
clientCreditsCache[client.id] = undefined;
updateClientCreditDisplay(client.id);
updatePaymentButtons();
if (isOnPOSPage()) renderPOS();
setTimeout(function() { if (posStep === 1 && isOnPOSPage()) posGoToStep2(); }, 300);
return;
}
if (posFilteredClients.length > 0) renderClientDropdown();
else { if (dropdown) dropdown.style.display = 'none'; }
}

function renderClientDropdown(){
var d = document.getElementById('posClientDropdown');
if (!d) return;
var h = '';
if (posFilteredClients.length === 0) h = '<div style="padding:8px;color:#94a3b8;text-align:center;font-size:24px;">Aucun</div>';
else {
posFilteredClients.forEach(function(c){
h += '<div onclick="posSelectClientFromDropdown(\''+c.id+'\',\''+escapeHtml(c.nom)+' '+escapeHtml(c.prenom)+'\')" style="padding:8px;cursor:pointer;border-bottom:1px solid #f1f5f9;font-size:24px;">' + escapeHtml(c.nom)+' '+escapeHtml(c.prenom) + ' <span style="color:#94a3b8;font-size:20px;">('+(c.telephone||'')+')</span></div>';
});
}
d.innerHTML = h;
d.style.display = 'block';
}

function posSelectClientFromDropdown(cid,cn){
posCurrentClient={id:cid,name:cn}; posCurrentTable='';
var s=document.getElementById('posClientSearchInput'); var t=document.getElementById('posTableNum');
var d=document.getElementById('posClientDropdown'); var clearBtn=document.getElementById('posClientClearBtn');
if(s) s.value=cn; if(t) t.value=''; if(d) d.style.display='none'; if(clearBtn) clearBtn.style.display='flex';
clientCreditsCache[cid] = undefined;
updatePaymentButtons(); updateClientCreditDisplay(cid);
if(isOnPOSPage()) renderPOS();
setTimeout(function() { if (posStep === 1 && isOnPOSPage()) posGoToStep2(); }, 300);
}

document.addEventListener('click',function(e){
var d=document.getElementById('posClientDropdown'); var s=document.getElementById('posClientSearchInput');
if(d && s && !s.contains(e.target) && !d.contains(e.target)) { d.style.display='none'; if (posCurrentClient && posCurrentClient.name) s.value = posCurrentClient.name; }
});

function updatePaymentButtons(){ setTimeout(function(){ var cb=document.getElementById('posCreditBtn'),pb=document.getElementById('posPartielBtn'),cc=posCurrentClient&&posCurrentClient.id; if(cb){ cb.disabled=!cc; cb.style.opacity=cc?'1':'0.4'; } if(pb){ pb.disabled=!cc; pb.style.opacity=cc?'1':'0.4'; } },300); }
function posSetTable(v){ posCurrentTable=v.trim(); if(posCurrentTable){ posCurrentClient=null; posPaymentMethod='espece'; var s=document.getElementById('posClientSearchInput'); if(s) s.value=''; document.getElementById('clientCreditDisplay').style.display='none'; var clearBtn=document.getElementById('posClientClearBtn'); if(clearBtn) clearBtn.style.display='none'; } }

function posAddToCartOrOpenOptions(pid){
    var p=posProductsList.find(function(x){ return x.id===pid; });
    if(!p) return;
    if(p.stock!==undefined&&p.stock<=0){ alert('Rupture'); return; }
    var cat=posCategoriesList.find(function(c){ return c.nom===p.categorie; }),isRecette=cat&&cat.recette===true;
    if(isRecette){ posCurrentProductId=pid; posOpenOptionsModal(pid); }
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

async function posOpenOptionsModal(pid) {
var p = posProductsList.find(function(x) { return x.id === pid; });
if (!p) return;
if (p.stock !== undefined && p.stock <= 0) { alert('Rupture'); return; }
try { var doc = await db.collection('products').doc(pid).get(); if (doc.exists) posCurrentProductIngredients = doc.data().ingredients || []; else posCurrentProductIngredients = []; }
catch(e) { posCurrentProductIngredients = []; }
if (typeof allStockData === 'undefined' || allStockData.length === 0) {
try { const snap = await db.collection('stock').orderBy('nom').get(); allStockData = []; snap.forEach(function(d) { var dd = d.data(); dd.id = d.id; allStockData.push(dd); }); } catch(e) {}
}
var grouped = {};
posCurrentProductIngredients.forEach(function(ing) {
var stockItem = allStockData.find(function(s) { return s.id === ing.idStock; });
var cat = stockItem ? (stockItem.categorie || 'Ingrédients') : 'Ingrédients';
if (!grouped[cat]) grouped[cat] = [];
grouped[cat].push({ nom: ing.nom, idStock: ing.idStock, quantite: ing.quantite || 1, unite: ing.unite || '', stockDisponible: stockItem ? (stockItem.quantite || 0) : 0 });
});
var order = ['Sauces', 'Légumes', 'Fruits', 'Viande', 'Poulet', 'Poisson', 'Ingrédients'];
var sortedCats = Object.keys(grouped).sort(function(a, b) { var ia = order.indexOf(a), ib = order.indexOf(b); if (ia !== -1 && ib !== -1) return ia - ib; if (ia !== -1) return -1; if (ib !== -1) return 1; return a.localeCompare(b); });
posCurrentProductId = pid;
var h = '<h4 style="font-size:1.2rem;margin-bottom:12px;">' + escapeHtml(p.nom) + '</h4>';
h += '<p style="color:#64748b;font-size:0.85rem;margin-bottom:12px;">Sélectionnez les ingrédients à conserver (décochez pour exclure) :</p>';
if (sortedCats.length === 0) h += '<div style="color:#94a3b8;padding:12px;">Aucun ingrédient pour ce produit</div>';
else {
sortedCats.forEach(function(cat) {
h += '<div style="margin-bottom:14px;"><label style="font-weight:700;font-size:0.9rem;display:block;margin-bottom:4px;">🥫 ' + escapeHtml(cat) + '</label><div style="display:flex;flex-wrap:wrap;gap:8px;">';
grouped[cat].forEach(function(ing) {
var disabled = ing.stockDisponible <= 0 ? 'disabled' : '';
var styleDisabled = ing.stockDisponible <= 0 ? 'opacity:0.5;' : '';
h += '<label style="display:flex;align-items:center;gap:6px;padding:8px 12px;border:2px solid #e2e8f0;border-radius:8px;cursor:' + (ing.stockDisponible <= 0 ? 'not-allowed' : 'pointer') + ';' + styleDisabled + '">';
h += '<input type="checkbox" class="pos-interdit-check" value="' + escapeHtml(ing.nom) + '" ' + disabled + ' checked> ' + escapeHtml(ing.nom);
if (ing.unite) h += ' (' + escapeHtml(ing.unite) + ')';
if (ing.stockDisponible > 0) h += ' <span style="font-size:0.7rem;color:#94a3b8;">stock: ' + ing.stockDisponible + '</span>';
else h += ' <span style="font-size:0.7rem;color:#ef4444;">❌ rupture</span>';
h += '</label>';
});
h += '</div></div>';
});
}
h += '<div style="margin-bottom:12px;"><label style="font-weight:700;font-size:0.9rem;">🌶️ Épices:</label><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">';
posEpicesList.forEach(function(s, idx) { h += '<label style="padding:6px 12px;border:2px solid #e2e8f0;border-radius:8px;cursor:pointer;font-size:0.85rem;"><input type="radio" name="pos-epice" value="' + s + '" ' + (idx === 0 ? 'checked' : '') + '> ' + s + '</label>'; });
h += '</div></div>';
h += '<div style="margin-bottom:12px;"><label style="font-weight:700;font-size:0.9rem;">🧂 Sel:</label><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">';
posSelList.forEach(function(s, idx) { h += '<label style="padding:6px 12px;border:2px solid #e2e8f0;border-radius:8px;cursor:pointer;font-size:0.85rem;"><input type="radio" name="pos-sel" value="' + s + '" ' + (idx === 0 ? 'checked' : '') + '> ' + s + '</label>'; });
h += '</div></div>';
h += '<div style="text-align:right;margin-top:16px;display:flex;gap:10px;justify-content:flex-end;"><button class="btn-cancel" onclick="closeModal()" style="font-size:0.9rem;padding:10px 20px;">Annuler</button><button class="btn-save" onclick="posConfirmOptions()" style="font-size:0.9rem;padding:10px 24px;"><i class="fas fa-check"></i> Ajouter au panier</button></div>';
openModal('Personnaliser - ' + escapeHtml(p.nom), h);
}

function posConfirmOptions() {
var interdits = [];
document.querySelectorAll('.pos-interdit-check:checked').forEach(function(cb) { interdits.push(cb.value); });
var epice = (document.querySelector('input[name="pos-epice"]:checked') || {}).value || 'Normal';
var sel = (document.querySelector('input[name="pos-sel"]:checked') || {}).value || 'Normal';
var p = posProductsList.find(function(x) { return x.id === posCurrentProductId; });
if (!p) { closeModal(); return; }
var ingredientsExclus = [];
document.querySelectorAll('.pos-interdit-check:checked').forEach(function(cb) { ingredientsExclus.push(cb.value.toLowerCase().trim()); });
var ex = posCart.find(function(x) { return x.id === posCurrentProductId; });
if (ex) { if (p.stock !== undefined && ex.quantite >= p.stock) { alert('Stock insuffisant'); closeModal(); return; } ex.quantite += 1; }
else { var pr = p.prixPromo && p.prixPromo > 0 ? p.prixPromo : p.prixVente; posCart.push({id: p.id, nom: p.nom, prixUnitaire: pr, prixAchat: p.prixAchat || 0, prixPromo: p.prixPromo || 0, prixVente: p.prixVente || 0, quantite: 1, categorie: p.categorie || '', imageBase64: p.imageBase64 || '', sauces: [], interdits: interdits, epice: epice, sel: sel, ingredientsExclus: ingredientsExclus}); }
decrementerIngredientsStock(posCurrentProductId, ingredientsExclus);
if (typeof window.onProductAdded === 'function') { window.onProductAdded(p.id); }
closeModal(); updateCartOnly();
posMultiCarts[posCurrentCartId] = posCart.slice();
posSauvegarderDonneesPanier(posCurrentCartId);
posSaveMultiCarts();
}

function decrementerIngredientsStock(productId, ingredientsExclus) {
db.collection('products').doc(productId).get().then(function(doc) {
if (!doc.exists) return;
var productData = doc.data();
var ingredients = productData.ingredients || [];
ingredients.forEach(function(ing) {
var isExcluded = ingredientsExclus.some(function(excl) { return excl === ing.nom.toLowerCase().trim(); });
if (!isExcluded && ing.idStock) {
var quantite = ing.quantite || 1;
db.collection('stock').doc(ing.idStock).get().then(function(stockDoc) {
if (!stockDoc.exists) return;
var stockData = stockDoc.data();
var nouveauStock = Math.max(0, (stockData.quantite || 0) - quantite);
db.collection('stock').doc(ing.idStock).update({ quantite: nouveauStock, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }).then(function() {
var stockItem = allStockData.find(function(s) { return s.id === ing.idStock; });
if (stockItem) { stockItem.quantite = nouveauStock; CacheDB.set('stock', ing.idStock, stockItem); }
if (typeof renderStockTable === 'function') { renderStockTable(); }
});
}).catch(function(err) { console.error('❌ Erreur récupération stock:', err); });
}
});
}).catch(function(err) { console.error('❌ Erreur récupération produit:', err); });
}

function updateCartOnly(){
if(!isOnPOSPage()) return;
var ci=document.querySelector('.pos-cart-items');
if(!ci) return;
var html='';
if(posCart.length===0) {
html='<div class="pos-cart-empty"><i class="fas fa-shopping-basket"></i><p>Panier vide</p></div>';
} else {
var isMobile = window.innerWidth < 700;
for(var k=0;k<posCart.length;k++){
var it=posCart[k], opts='';
if(it.interdits&&it.interdits.length) opts+=' <span style="color:#ef4444;font-size:0.5rem;">🚫'+escapeHtml(it.interdits.join(','))+'</span>';
if(it.epice&&it.epice!=='Normal') opts+=' <span style="color:#d97706;font-size:0.5rem;">🌶️'+escapeHtml(it.epice)+'</span>';
if(it.sel&&it.sel!=='Normal') opts+=' <span style="color:#4f46e5;font-size:0.5rem;">🧂'+escapeHtml(it.sel)+'</span>';
var btnSize = isMobile ? '28px' : '24px';
var fontSize = isMobile ? '0.6rem' : '0.5rem';
var qtySize = isMobile ? '0.8rem' : '0.65rem';
var nameSize = isMobile ? '13px' : '0.7rem';
var priceSize = isMobile ? '0.5rem' : '0.5rem';
var totalSize = isMobile ? '14px' : '0.65rem';
html+='<div class="pos-cart-item" style="display:flex;align-items:center;justify-content:space-between;padding:4px 2px;border-bottom:1px solid var(--border);gap:4px;">' +
'<div class="pos-cart-item-info" style="flex:1;min-width:0;display:flex;flex-direction:column;">' +
'<span class="pos-cart-item-name" style="font-size:'+nameSize+';font-weight:600;display:block;word-break:break-word;white-space:normal;line-height:1.3;">'+escapeHtml(it.nom)+opts+'</span>' +
'<span class="pos-cart-item-price" style="font-size:'+priceSize+';color:var(--text-secondary);">'+it.prixUnitaire.toFixed(2)+' MAD</span>' +
'</div>' +
'<div class="pos-cart-item-actions" style="display:flex;align-items:center;gap:3px;flex-shrink:0;">' +
'<button class="pos-qty-btn" onclick="posUpdateQty('+k+',-1)" style="width:'+btnSize+';height:'+btnSize+';border-radius:50%;border:2px solid var(--border);background:var(--white);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:'+fontSize+';transition:all 0.2s;box-shadow:0 1px 3px rgba(0,0,0,0.05);"><i class="fas fa-minus"></i></button>' +
'<input type="number" class="pos-qty-input" value="'+it.quantite+'" min="1" style="font-size:'+qtySize+';font-weight:700;min-width:34px;max-width:48px;text-align:center;color:#111827;border:1.5px solid var(--border);border-radius:8px;padding:2px 4px;background:#fff;outline:none;" onchange="posUpdateQtyInput('+k+',this.value)" onkeydown="if(event.key===\'Enter\'){this.blur();}" onclick="event.stopPropagation();">' +
'<button class="pos-qty-btn" onclick="posUpdateQty('+k+',1)" style="width:'+btnSize+';height:'+btnSize+';border-radius:50%;border:2px solid var(--border);background:var(--white);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:'+fontSize+';transition:all 0.2s;box-shadow:0 1px 3px rgba(0,0,0,0.05);"><i class="fas fa-plus"></i></button>' +
'<button class="pos-remove-btn" onclick="posRemoveItem('+k+')" style="background:none;border:none;color:#ef4444;cursor:pointer;padding:2px;font-size:0.8rem;transition:all 0.2s;"><i class="fas fa-times"></i></button>' +
'</div>' +
'<span class="pos-cart-item-total" style="font-size:'+totalSize+';font-weight:700;min-width:50px;text-align:right;flex-shrink:0;">'+(it.prixUnitaire*it.quantite).toFixed(2)+' MAD</span>' +
'</div>';
}
}
ci.innerHTML=html;
var badge=document.querySelector('.pos-cart-badge');
if(badge) badge.textContent=posCart.length;
var tr=document.querySelector('.pos-cart-total-row span:last-child');
if(tr){ var st=posCalculateTotal(),t=st-posDiscountMAD; tr.textContent=t.toFixed(2)+' MAD'; }
var vb=document.querySelector('.pos-validate-btn');
if(vb) { vb.disabled=posCart.length===0; }
}


function getNextFactureNum(){ factureCounter=parseInt(localStorage.getItem('factureCounter'))||0; factureCounter++; localStorage.setItem('factureCounter',factureCounter); return 'FACT-'+new Date().getFullYear()+'-'+String(factureCounter).padStart(5,'0'); }

function renderPOS(){
applyDynamicContentScroll();
if(!isOnPOSPage()) return;
var now=Date.now(); if(now-posLastRenderTime<100&&posCart.length>0) return; posLastRenderTime=now;
var c=document.getElementById('dynamicContent'); if(!c) return;
if(posCart.length===0&&posStep===1){ buildFullPOS(c); return; }
if(document.querySelector('.pos-container')&&posStep===1&&posCart.length>0){
var productPanel = document.querySelector('.pos-products-panel');
if (productPanel) productPanel.style.display = 'flex';
updateCartOnly();
filterProductGrid();
var tr=document.querySelector('.pos-cart-total-row span:last-child');
if(tr){ var st=posCalculateTotal(),t=st-posDiscountMAD; tr.textContent=t.toFixed(2)+' MAD'; }
return;
}
buildFullPOS(c);
}

function buildFullPOS(c){
if(posProductsList.length===0&&posCategoriesList.length===0){ c.innerHTML='<div style="text-align:center;padding:40px;"><i class="fas fa-spinner fa-spin" style="font-size:2rem;color:#14B8A6;"></i><p>Chargement...</p></div>'; return; }
var st=posCalculateTotal(),t=st-posDiscountMAD;
var isMobile = window.innerWidth < 700;

var topBar = '<div class="pos-top-bar" style="display:flex;align-items:center;gap:'+(isMobile?'8px':'12px')+';margin-bottom:8px;padding:'+(isMobile?'10px 10px':'12px 16px')+';background:rgba(255,255,255,0.85);backdrop-filter:blur(20px);border-radius:999px;box-shadow:0 8px 22px rgba(37,99,235,0.10),inset 0 1px 0 rgba(255,255,255,0.9);flex-wrap:nowrap;width:100%;box-sizing:border-box;overflow:visible;min-height:'+(isMobile?'72px':'80px')+';">' +

'<div class="pos-steps-nav" style="display:flex;align-items:center;justify-content:flex-start;gap:'+(isMobile?'6px':'10px')+';width:70%;flex:0 0 70%;min-width:0;overflow:visible;align-self:center;">' +
'<div class="pos-step ' + (posStep === 1 ? 'active' : '') + '" style="flex:0 1 auto;min-width:0;display:flex;align-items:center;justify-content:center;gap:'+(isMobile?'6px':'8px')+';font-size:'+(isMobile?'13px':'15px')+';font-weight:800;color:' + (posStep === 1 ? '#fff' : '#475569') + ';cursor:pointer;padding:'+(isMobile?'10px 14px':'12px 22px')+';border-radius:999px;transition:all 0.25s cubic-bezier(0.4,0,0.2,1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-0.01em;height:'+(isMobile?'48px':'54px')+';align-self:center;' + (posStep === 1 ? 'background:linear-gradient(135deg,#3B82F6 0%,#2563EB 55%,#1D4ED8 100%);box-shadow:0 8px 18px rgba(37,99,235,0.45),inset 0 1px 0 rgba(255,255,255,0.40),inset 0 -1px 0 rgba(0,0,0,0.10);' : 'background:linear-gradient(135deg,rgba(255,255,255,0.95),rgba(241,245,249,0.95));box-shadow:0 2px 6px rgba(15,23,42,0.06),inset 0 1px 0 rgba(255,255,255,0.95);') + '" onclick="posNaviguerEtape(1)">' +
'<span class="step-number" style="display:inline-flex;align-items:center;justify-content:center;width:'+(isMobile?'26px':'30px')+';height:'+(isMobile?'26px':'30px')+';border-radius:50%;background:' + (posStep === 1 ? 'rgba(255,255,255,0.28)' : 'linear-gradient(135deg,#DBEAFE,#BFDBFE)') + ';color:' + (posStep === 1 ? '#fff' : '#2563EB') + ';font-size:'+(isMobile?'13px':'15px')+';font-weight:900;flex-shrink:0;box-shadow:' + (posStep === 1 ? 'inset 0 1px 0 rgba(255,255,255,0.50)' : 'inset 0 1px 0 rgba(255,255,255,0.90),0 1px 3px rgba(37,99,235,0.20)') + ';">1</span>' +
'<span style="overflow:hidden;text-overflow:ellipsis;">Panier</span></div>' +
'<div class="pos-step ' + (posStep === 2 ? 'active' : '') + '" style="flex:0 1 auto;min-width:0;display:flex;align-items:center;justify-content:center;gap:'+(isMobile?'6px':'8px')+';font-size:'+(isMobile?'13px':'15px')+';font-weight:800;color:' + (posStep === 2 ? '#fff' : '#475569') + ';cursor:pointer;padding:'+(isMobile?'10px 14px':'12px 22px')+';border-radius:999px;transition:all 0.25s cubic-bezier(0.4,0,0.2,1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-0.01em;height:'+(isMobile?'48px':'54px')+';align-self:center;' + (posStep === 2 ? 'background:linear-gradient(135deg,#3B82F6 0%,#2563EB 55%,#1D4ED8 100%);box-shadow:0 8px 18px rgba(37,99,235,0.45),inset 0 1px 0 rgba(255,255,255,0.40),inset 0 -1px 0 rgba(0,0,0,0.10);' : 'background:linear-gradient(135deg,rgba(255,255,255,0.95),rgba(241,245,249,0.95));box-shadow:0 2px 6px rgba(15,23,42,0.06),inset 0 1px 0 rgba(255,255,255,0.95);') + '" onclick="posNaviguerEtape(2)">' +
'<span class="step-number" style="display:inline-flex;align-items:center;justify-content:center;width:'+(isMobile?'26px':'30px')+';height:'+(isMobile?'26px':'30px')+';border-radius:50%;background:' + (posStep === 2 ? 'rgba(255,255,255,0.28)' : 'linear-gradient(135deg,#DBEAFE,#BFDBFE)') + ';color:' + (posStep === 2 ? '#fff' : '#2563EB') + ';font-size:'+(isMobile?'13px':'15px')+';font-weight:900;flex-shrink:0;box-shadow:' + (posStep === 2 ? 'inset 0 1px 0 rgba(255,255,255,0.50)' : 'inset 0 1px 0 rgba(255,255,255,0.90),0 1px 3px rgba(37,99,235,0.20)') + ';">2</span>' +
'<span style="overflow:hidden;text-overflow:ellipsis;">Paiement</span></div>' +
'</div>';



    /* --- DROITE : icônes Tables / En ligne 30% — alignées en haut --- */
if (!window.posIsClientMode) {
topBar += '<div class="pos-tables-enligne-bar" style="display:flex;align-items:center;justify-content:flex-end;gap:'+(isMobile?'8px':'10px')+';width:30%;flex:0 0 30%;min-width:0;overflow:visible;align-self:center;">' +
'<button id="posTablesBtn" onclick="posAfficherCommandesTables()" title="Commandes Tables" style="position:relative;align-self:center;width:'+(isMobile?'48px':'54px')+';height:'+(isMobile?'48px':'54px')+';display:inline-flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;border:none;border-radius:'+(isMobile?'14px':'16px')+';cursor:pointer;box-shadow:0 6px 16px rgba(37,99,235,0.45),inset 0 1px 0 rgba(255,255,255,0.30);overflow:visible;flex-shrink:0;">' +
'<i class="fas fa-utensils" style="font-size:'+(isMobile?'18px':'20px')+';"></i>' +
'<span style="position:absolute;top:-6px;right:-6px;min-width:'+(isMobile?'22px':'24px')+';height:'+(isMobile?'22px':'24px')+';padding:0 6px;border-radius:999px;background:linear-gradient(135deg,#EF4444,#DC2626);color:#fff;font-size:'+(isMobile?'12px':'13px')+';font-weight:900;line-height:1;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(239,68,68,0.55),0 0 0 2px #fff;pointer-events:none;">'+posCommandesTablesCount+'</span>' +
'</button>' +
'<button id="posEnLigneBtn" onclick="navigateTo(\'commandes\')" title="Commandes En ligne" style="position:relative;align-self:center;width:'+(isMobile?'48px':'54px')+';height:'+(isMobile?'48px':'54px')+';display:inline-flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#3B82F6,#06B6D4);color:#fff;border:none;border-radius:'+(isMobile?'14px':'16px')+';cursor:pointer;box-shadow:0 6px 16px rgba(6,182,212,0.45),inset 0 1px 0 rgba(255,255,255,0.30);overflow:visible;flex-shrink:0;">' +
'<i class="fas fa-globe" style="font-size:'+(isMobile?'18px':'20px')+';"></i>' +
'<span style="position:absolute;top:-6px;right:-6px;min-width:'+(isMobile?'22px':'24px')+';height:'+(isMobile?'22px':'24px')+';padding:0 6px;border-radius:999px;background:linear-gradient(135deg,#EF4444,#DC2626);color:#fff;font-size:'+(isMobile?'12px':'13px')+';font-weight:900;line-height:1;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(239,68,68,0.55),0 0 0 2px #fff;pointer-events:none;">'+posCommandesEnLigneCount+'</span>' +
'</button>' +
'</div>';
}
topBar += '</div>';

/* ===== BARRE MULTI-PANIERS ===== */
var multiCartBar = '<div class="pos-multi-carts-bar" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 12px;background:rgba(255,255,255,0.9);backdrop-filter:blur(18px);border-radius:16px;box-shadow:0 6px 18px rgba(37,99,235,0.08);margin-bottom:6px;">';
var cartCount = Object.keys(posMultiCarts).length;
var isMax = cartCount >= MAX_PANIERS;
multiCartBar += '<button onclick="posCreateNewCart()" style="background:linear-gradient(135deg,#3B82F6,#2563EB 60%,#1D4ED8);color:#fff;border:none;border-radius:12px;padding:8px 16px;font-size:13px;font-weight:800;cursor:' + (isMax ? 'not-allowed' : 'pointer') + ';display:flex;align-items:center;gap:6px;box-shadow:0 6px 18px rgba(37,99,235,0.45);opacity:' + (isMax ? '0.6' : '1') + ';" ' + (isMax ? 'disabled' : '') + '><i class="fas fa-plus"></i> Nouveau panier</button>';

var cartKeys = Object.keys(posMultiCarts);
for (var k = 0; k < cartKeys.length; k++) {
var cid = cartKeys[k];
var isActive = (cid === posCurrentCartId);
var count = (posMultiCarts[cid] || []).length;
var total = 0;
var items = posMultiCarts[cid] || [];
for (var itm = 0; itm < items.length; itm++) total += (items[itm].prixUnitaire || 0) * (items[itm].quantite || 0);
var clientName = '';
if (posMultiPaniersData[cid] && posMultiPaniersData[cid].client) clientName = posMultiPaniersData[cid].client.name || '';
var displayName = clientName ? clientName.substring(0, 12) : '';
var bgColor = isActive ? 'linear-gradient(135deg,#3B82F6,#2563EB)' : 'rgba(255,255,255,0.9)';
var textColor = isActive ? '#fff' : '#1E293B';
multiCartBar += '<div style="display:flex;align-items:center;gap:6px;border:none;border-radius:14px;background:' + bgColor + ';padding:6px 12px;box-shadow:0 3px 10px rgba(37,99,235,0.15);' + (isActive?'box-shadow:0 8px 20px rgba(37,99,235,0.45);':'') + '">';
multiCartBar += '<button onclick="posSwitchToCart(\'' + cid + '\')" style="background:none;border:none;cursor:pointer;font-weight:800;font-size:13px;color:' + textColor + ';padding:0;">' + cid + ' (' + count + ')</button>';
if (displayName) multiCartBar += '<span style="font-size:10px;color:'+(isActive?'rgba(255,255,255,0.8)':'#94a3b8')+';max-width:60px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escapeHtml(displayName) + '</span>';
if (count > 0) multiCartBar += '<span style="font-size:11px;font-weight:700;color:'+(isActive?'#fff':'#2563EB')+';">' + total.toFixed(0) + ' MAD</span>';
if (cartKeys.length > 1) multiCartBar += '<button onclick="posDeleteCart(\'' + cid + '\')" style="background:none;border:none;color:'+(isActive?'#fff':'#ef4444')+';cursor:pointer;font-size:14px;padding:0 2px;font-weight:900;">✕</button>';
multiCartBar += '</div>';
}
var grandTotal = posGetTotalAllCarts();
multiCartBar += '<span style="font-size:12px;color:#64748b;margin-left:auto;font-weight:700;">Total: ' + grandTotal.toFixed(2) + ' MAD</span>';
if (cartKeys.length > 1) multiCartBar += '<button onclick="posResetAllCarts()" style="background:linear-gradient(135deg,#EF4444,#DC2626);color:#fff;border:none;border-radius:10px;padding:6px 10px;font-size:11px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(239,68,68,0.4);">🗑️ Tout</button>';
multiCartBar += '</div>';

/* ===== PANNEAU PRODUITS ===== */
var productPanelDisplay = (posStep === 2) ? 'display:none;' : '';
var mobileCartStyle = '';
if (isMobile) mobileCartStyle = 'width:100% !important;max-height:35vh !important;min-height:150px !important;margin-top:4px !important;flex:1 !important;';
var gridCols = isMobile ? 'repeat(3, 1fr)' : 'repeat(auto-fill, minmax(140px, 1fr))';
var gridGap = isMobile ? '6px' : '12px';
var gridPadding = isMobile ? '4px' : '6px';
var panelPadding = isMobile ? '10px' : '16px';

var h='<div class="pos-container' + (posStep===2 ? ' pos-container-full' : '') + '" style="display:flex;flex-direction:column;gap:10px;height:auto;padding-bottom:30px;">' +
topBar + multiCartBar +
'<div class="pos-row" style="display:flex;flex-direction:column;gap:10px;width:100%;height:auto;">' +
'<div class="pos-products-panel" style="' + productPanelDisplay + 'padding:'+panelPadding+';width:100%;background:rgba(255,255,255,0.94);backdrop-filter:blur(22px);border-radius:24px;box-shadow:0 14px 36px rgba(15,23,42,0.08),inset 0 1px 0 rgba(255,255,255,0.95);display:flex;flex-direction:column;height:auto;overflow:visible;min-height:350px;max-height:80vh;flex:8;">' +

'<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;">' +
'<div id="posToolsContainer" style="display:flex;flex-direction:column;gap:8px;margin-bottom:2px;padding:10px 12px;background:linear-gradient(135deg,rgba(239,246,255,0.95),rgba(219,234,254,0.7));border-radius:18px;box-shadow:inset 0 1px 0 rgba(255,255,255,0.9),0 4px 12px rgba(37,99,235,0.06);">' +
'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
'<div style="flex:1;min-width:140px;display:flex;align-items:center;background:#fff;border:none;border-radius:999px;padding:2px 14px;position:relative;height:'+(isMobile?'38px':'44px')+';box-shadow:0 4px 12px rgba(15,23,42,0.08),inset 0 1px 0 rgba(255,255,255,0.95);">' +
'<i class="fas fa-search" style="color:#94A3B8;margin-right:8px;font-size:'+(isMobile?'14px':'16px')+';"></i>' +
'<input type="text" id="posSearchInput" placeholder="Rechercher un produit..." value="'+escapeHtml(posSearchQuery)+'" onkeyup="posSearchProducts(this.value); updateClearButtonVisibility();" oninput="updateClearButtonVisibility();" style="border:none;outline:none;padding:0;width:100%;background:transparent;font-size:'+(isMobile?'14px':'15px')+';font-weight:600;padding-right:28px;height:'+(isMobile?'38px':'44px')+';color:#07122B;">' +
'<button id="posSearchClearBtn" onclick="clearPosSearch()" style="display:'+(posSearchQuery ? 'flex' : 'none')+';position:absolute;right:10px;background:none;border:none;cursor:pointer;padding:2px;color:#94A3B8;font-size:'+(isMobile?'15px':'17px')+';align-items:center;justify-content:center;"><i class="fas fa-times-circle"></i></button>' +
'</div>' +
'<button id="posMicBtn" title="Recherche vocale" style="background:#fff;border:none;border-radius:50%;width:'+(isMobile?'40px':'44px')+';height:'+(isMobile?'40px':'44px')+';cursor:pointer;font-size:'+(isMobile?'16px':'18px')+';display:flex;align-items:center;justify-content:center;color:#2563EB;box-shadow:0 4px 12px rgba(15,23,42,0.08);" onclick="posToggleVoiceSearch()"><i class="fas fa-microphone"></i></button>' +
'<button id="posAiBtn" title="Commande vocale IA" style="background:linear-gradient(135deg,#8B5CF6,#7C3AED);border:none;border-radius:50%;width:'+(isMobile?'40px':'44px')+';height:'+(isMobile?'40px':'44px')+';cursor:pointer;font-size:'+(isMobile?'16px':'18px')+';display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 4px 12px rgba(139,92,246,0.35);" onclick="posOuvrirCommandeVocaleAi()"><i class="fas fa-robot"></i></button>' +
'</div>' +
'</div>' +
'</div>' +
'<div class="pos-products-grid" id="posProductGrid" style="grid-template-columns:'+gridCols+';gap:'+gridGap+';padding:'+gridPadding+';overflow-x:hidden;overflow-y:auto;flex-wrap:wrap;align-content:start;flex:1;contain:layout paint;content-visibility:auto;"></div>' +
'</div>' +
'<div class="pos-cart-panel" style="' + (isMobile ? mobileCartStyle : 'width:100%;background:rgba(255,255,255,0.94);backdrop-filter:blur(22px);border-radius:24px;box-shadow:0 14px 36px rgba(15,23,42,0.08);display:flex;flex-direction:column;margin-top:6px;max-height:35vh;flex:2;min-height:120px;') + '">';

if(posStep===1){
h+='<div class="pos-cart-header" style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-bottom:1px solid #DBEAFE;flex-shrink:0;"><h3 style="font-size:'+(isMobile?'18px':'20px')+';cursor:pointer;display:flex;align-items:center;gap:8px;font-weight:800;color:#07122B;" onclick="document.querySelector(\'.pos-cart-panel\').scrollIntoView({behavior:\'smooth\',block:\'start\'})"><i class="fas fa-shopping-cart" style="color:#2563EB;"></i> Panier <span class="pos-cart-badge" style="background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;border-radius:50%;padding:2px 8px;font-size:'+(isMobile?'12px':'13px')+';font-weight:800;box-shadow:0 4px 12px rgba(37,99,235,0.45);">'+posCart.length+'</span></h3><button class="pos-clear-btn" onclick="posResetCart()" style="font-size:'+(isMobile?'12px':'13px')+';background:linear-gradient(135deg,#EF4444,#DC2626);color:#fff;border:none;border-radius:10px;padding:'+(isMobile?'5px 10px':'6px 14px')+';cursor:pointer;font-weight:700;display:flex;align-items:center;gap:6px;box-shadow:0 4px 12px rgba(239,68,68,0.4);"><i class="fas fa-trash-alt"></i> Vider</button></div><div class="pos-cart-items" style="flex:1;overflow-y:auto;padding:8px;min-height:60px;max-height:180px;">';
if(posCart.length===0){ h+='<div class="pos-cart-empty" style="text-align:center;padding:15px 8px;color:#94a3b8;"><i class="fas fa-shopping-basket" style="font-size:'+(isMobile?'24px':'30px')+';"></i><p style="font-size:'+(isMobile?'13px':'0.9rem')+';">Panier vide</p></div>'; }
else{
for(var k=0;k<posCart.length;k++){
var it=posCart[k], opts='';
if(it.interdits&&it.interdits.length) opts+=' <span style="color:#ef4444;font-size:0.55rem;">🚫'+escapeHtml(it.interdits.join(','))+'</span>';
if(it.epice&&it.epice!=='Normal') opts+=' <span style="color:#d97706;font-size:0.55rem;">🌶️'+escapeHtml(it.epice)+'</span>';
if(it.sel&&it.sel!=='Normal') opts+=' <span style="color:#4f46e5;font-size:0.55rem;">🧂'+escapeHtml(it.sel)+'</span>';
var btnSize = isMobile ? '30px' : '28px';
var fontSize = isMobile ? '0.65rem' : '0.7rem';
var qtySize = isMobile ? '0.9rem' : '0.95rem';
var nameSize = isMobile ? '14px' : '14px';
var priceSize = isMobile ? '12px' : '13px';
var totalSize = isMobile ? '15px' : '16px';
h+='<div class="pos-cart-item" style="display:flex;align-items:center;justify-content:space-between;padding:10px;border:none;border-radius:14px;gap:8px;margin-bottom:6px;background:linear-gradient(160deg,#FFFFFF 0%,#F8FBFF 100%);box-shadow:0 2px 8px rgba(15,23,42,0.05),inset 0 1px 0 rgba(255,255,255,0.95);">' +
'<div class="pos-cart-item-info" style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;">' +
'<span class="pos-cart-item-name" style="font-size:'+nameSize+';font-weight:800;display:block;word-break:break-word;white-space:normal;line-height:1.3;color:#07122B;">'+escapeHtml(it.nom)+opts+'</span>' +
'<span class="pos-cart-item-price" style="font-size:'+priceSize+';color:#2563EB;font-weight:700;">'+it.prixUnitaire.toFixed(2)+' MAD</span>' +
'</div>' +
'<div class="pos-cart-item-actions" style="display:flex;align-items:center;gap:4px;flex-shrink:0;">' +
'<button class="pos-qty-btn" onclick="posUpdateQty('+k+',-1)" style="width:'+btnSize+';height:'+btnSize+';border-radius:50%;border:none;background:linear-gradient(135deg,#EFF6FF,#DBEAFE);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:'+fontSize+';color:#1D4ED8;box-shadow:inset 0 1px 0 rgba(255,255,255,0.85),0 2px 6px rgba(37,99,235,0.14);"><i class="fas fa-minus"></i></button>' +
'<input type="number" class="pos-qty-input" value="'+it.quantite+'" min="1" style="font-size:'+qtySize+';font-weight:800;min-width:40px;max-width:56px;text-align:center;color:#07122B;border:1.5px solid #DBEAFE;border-radius:8px;padding:2px 4px;background:#fff;outline:none;font-family:Manrope,sans-serif;" onchange="posUpdateQtyInput('+k+',this.value)" onkeydown="if(event.key===\'Enter\'){this.blur();}" onclick="event.stopPropagation();">' +
'<button class="pos-qty-btn" onclick="posUpdateQty('+k+',1)" style="width:'+btnSize+';height:'+btnSize+';border-radius:50%;border:none;background:linear-gradient(135deg,#EFF6FF,#DBEAFE);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:'+fontSize+';color:#1D4ED8;box-shadow:inset 0 1px 0 rgba(255,255,255,0.85),0 2px 6px rgba(37,99,235,0.14);"><i class="fas fa-plus"></i></button>' +
'<button class="pos-remove-btn" onclick="posRemoveItem('+k+')" style="border:none;color:#ef4444;cursor:pointer;padding:6px;font-size:15px;border-radius:10px;background:linear-gradient(135deg,#FEF2F2,#FEE2E2);box-shadow:0 2px 6px rgba(239,68,68,0.18);"><i class="fas fa-times"></i></button>' +
'</div>' +
'<span class="pos-cart-item-total" style="font-size:'+totalSize+';font-weight:900;min-width:60px;text-align:right;flex-shrink:0;color:#2563EB;">'+(it.prixUnitaire*it.quantite).toFixed(2)+' MAD</span>' +
'</div>';
}
}
h+='</div><div style="padding:4px 8px;display:flex;gap:6px;align-items:center;flex-shrink:0;"><label style="font-size:'+(isMobile?'13px':'14px')+';font-weight:700;">Remise:</label><input type="number" id="posDiscountMAD" value="'+posDiscountMAD+'" min="0" step="0.01" onchange="posUpdateDiscountMAD(this.value)" style="width:70px;padding:6px;border:none;border-radius:10px;font-size:'+(isMobile?'13px':'14px')+';background:#F8FAFC;box-shadow:inset 0 1px 0 rgba(255,255,255,0.85);"></div><div class="pos-cart-footer" style="padding:4px 0;flex-shrink:0;">'+(posDiscountMAD>0?'<div style="display:flex;justify-content:space-between;font-size:'+(isMobile?'13px':'14px')+';padding:2px 8px;"><span>Sous-total</span><span>'+st.toFixed(2)+'</span></div><div style="display:flex;justify-content:space-between;color:#ef4444;font-size:'+(isMobile?'13px':'14px')+';padding:2px 8px;"><span>Remise</span><span>-'+posDiscountMAD.toFixed(2)+'</span></div>':'')+'<div class="pos-cart-total-row" style="display:flex;justify-content:space-between;font-size:'+(isMobile?'20px':'22px')+';font-weight:900;padding:16px 22px;border:none;border-radius:18px;background:linear-gradient(135deg,#3B82F6 0%,#2563EB 55%,#7C3AED 100%);color:#fff;box-shadow:0 14px 32px rgba(37,99,235,0.45);"><span style="text-transform:uppercase;letter-spacing:0.1em;font-weight:800;">Total</span><span style="font-weight:900;letter-spacing:-0.03em;">'+t.toFixed(2)+' MAD</span></div>' +
'<button class="pos-validate-btn" onclick="posGoToStep2()" '+(posCart.length===0?'disabled':'')+' style="width:100%;padding:16px;background:linear-gradient(135deg,#3B82F6 0%,#2563EB 30%,#06B6D4 65%,#7C3AED 100%);color:#fff;border:none;border-radius:18px;font-size:18px;font-weight:800;height:56px;cursor:pointer;transition:all 0.28s cubic-bezier(0.4,0,0.2,1);display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:14px;box-shadow:0 16px 38px rgba(37,99,235,0.50),0 6px 14px rgba(6,182,212,0.30),0 4px 12px rgba(124,58,237,0.25);"><i class="fas fa-check-circle"></i> Valider</button>' +
'<button onclick="document.querySelector(\'.pos-steps-nav\').scrollIntoView({behavior:\'smooth\',block:\'start\'})" style="position:fixed;bottom:20px;right:20px;width:70px;height:70px;border-radius:50%;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;border:none;font-size:28px;cursor:pointer;box-shadow:0 4px 15px rgba(0,0,0,0.25);z-index:9999;display:flex;align-items:center;justify-content:center;"><i class="fas fa-arrow-up"></i></button>' +
'</div>';
} else {
var canCredit=posCurrentClient&&posCurrentClient.id;
var creditDisplay = '';
if (posCurrentClient && posCurrentClient.id) creditDisplay = '<div id="clientCreditDisplay" style="font-size:20px;font-weight:700;padding:2px 0;text-align:right;"></div>';
h+='<div class="pos-cart-header" style="padding:8px 12px;border-bottom:1px solid #DBEAFE;flex-shrink:0;"><h3 style="font-size:'+(isMobile?'16px':'18px')+';display:flex;align-items:center;gap:8px;font-weight:800;"><i class="fas fa-credit-card" style="color:#2563EB;"></i> Paiement</h3></div><div class="pos-payment-form" style="padding:8px 12px;flex:1;overflow-y:auto;max-height:400px;"><div style="margin-bottom:6px;">' +
'<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;"><label style="font-size:'+(isMobile?'13px':'14px')+';font-weight:700;flex-shrink:0;">Client</label>' +
'<button onclick="posAjouterNouveauClient()" style="background:linear-gradient(135deg,#8B5CF6,#7C3AED);color:#fff;border:none;border-radius:10px;padding:6px 14px;font-size:'+(isMobile?'12px':'13px')+';font-weight:700;cursor:pointer;display:flex;align-items:center;gap:6px;flex-shrink:0;box-shadow:0 4px 12px rgba(124,58,237,0.4);"><i class="fas fa-plus"></i> Nouveau</button></div>' +
'<div style="position:relative;">' +
'<div style="display:flex;align-items:center;background:#fff;border:none;border-radius:12px;padding:4px 10px;position:relative;box-shadow:0 4px 12px rgba(15,23,42,0.08),inset 0 1px 0 rgba(255,255,255,0.95);">' +
'<input type="text" id="posClientSearchInput" placeholder="🔍 Cliquez et tapez..." onkeyup="posSearchClient(this.value)" onfocus="if(this.value)posSearchClient(this.value)" autocomplete="off" value="'+(posCurrentClient?escapeHtml(posCurrentClient.name):'')+'" style="border:none;outline:none;padding:6px 0;width:100%;background:transparent;font-size:18px !important;font-weight:700 !important;padding-right:24px;">' +
'<button id="posClientClearBtn" onclick="clearClientSearch()" style="display:'+((posCurrentClient && posCurrentClient.name) ? 'flex' : 'none')+';position:absolute;right:6px;background:none;border:none;cursor:pointer;padding:2px;color:#94a3b8;font-size:1rem;"><i class="fas fa-times-circle"></i></button>' +
'</div>' +
'<div id="posClientDropdown" style="display:none;position:absolute;top:100%;left:0;right:0;background:#fff;border:2px solid #e2e8f0;border-radius:0 0 12px 12px;max-height:150px;overflow-y:auto;z-index:50;"></div>' +
'</div>'+creditDisplay+'</div><div style="margin:6px 0;font-size:0.7rem;text-align:center;color:#94a3b8;font-weight:700;">— OU —</div><div style="margin-bottom:8px;"><label style="font-size:'+(isMobile?'13px':'14px')+';font-weight:700;">Table</label><input type="text" id="posTableNum" value="'+escapeHtml(posCurrentTable)+'" onchange="posSetTable(this.value)" style="width:100%;padding:8px 12px;border:none;border-radius:12px;font-size:'+(isMobile?'15px':'16px')+';font-weight:600;background:#F8FAFC;box-shadow:inset 0 1px 0 rgba(255,255,255,0.85);"></div><div style="margin-bottom:8px;"><div style="padding:12px;background:linear-gradient(135deg,#EFF6FF,#DBEAFE);border-radius:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,0.9);"><div style="font-size:'+(isMobile?'18px':'20px')+';font-weight:700;color:#07122B;">Articles: '+posCart.length+'</div>' +
(posDiscountMAD>0?'<div style="color:#ef4444;font-size:'+(isMobile?'16px':'18px')+';font-weight:700;">Remise: -'+posDiscountMAD.toFixed(2)+'</div>':'') +
'<div style="font-size:'+(isMobile?'18px':'20px')+';font-weight:900;color:#2563EB;">Total: '+t.toFixed(2)+' MAD</div></div></div><div style="margin-bottom:8px;"><label style="font-size:'+(isMobile?'13px':'14px')+';font-weight:700;">Vendeur</label><input type="text" id="posVendeur" value="'+(window.currentUserData?escapeHtml(window.currentUserData.userData.prenom+' '+window.currentUserData.userData.nom):'')+'" style="width:100%;padding:8px 12px;border:none;border-radius:12px;font-size:'+(isMobile?'15px':'16px')+';font-weight:600;background:#F8FAFC;box-shadow:inset 0 1px 0 rgba(255,255,255,0.85);"></div><div style="margin-bottom:8px;"><div style="display:flex;gap:6px;">' +
'<button class="pos-payment-btn '+(posPaymentMethod==='espece'?'active':'')+'" onclick="posSetPaymentMethod(\'espece\')" style="font-size:'+(isMobile?'14px':'15px')+' !important;font-weight:800 !important;padding:10px 12px;height:auto;min-height:44px;border:none;border-radius:14px;"><i class="fas fa-money-bill-wave"></i> Espèces</button>' +
'<button class="pos-payment-btn '+(posPaymentMethod==='credit'?'active':'')+'" onclick="posSetPaymentMethod(\'credit\')" id="posCreditBtn" '+(canCredit?'':'disabled style="opacity:0.4;"')+' style="font-size:'+(isMobile?'14px':'15px')+' !important;font-weight:800 !important;padding:10px 12px;height:auto;min-height:44px;border:none;border-radius:14px;"><i class="fas fa-credit-card"></i> Crédit</button>' +
'<button class="pos-payment-btn '+(posPaymentMethod==='partiel'?'active':'')+'" onclick="posSetPaymentMethod(\'partiel\')" id="posPartielBtn" '+(canCredit?'':'disabled style="opacity:0.4;"')+' style="font-size:'+(isMobile?'14px':'15px')+' !important;font-weight:800 !important;padding:10px 12px;height:auto;min-height:44px;border:none;border-radius:14px;"><i class="fas fa-hand-holding-usd"></i> Partiel</button>' +
'</div></div>';
if(posPaymentMethod==='espece'||posPaymentMethod==='partiel') {
h+='<div style="margin-bottom:8px;"><label style="font-size:'+(isMobile?'13px':'14px')+';font-weight:700;">Montant donné</label><input type="number" id="posAmountGiven" placeholder="0.00" value="'+(posAmountGiven>0?posAmountGiven:'')+'" onkeyup="posCalculateChange()" style="width:100%;padding:10px;border:none;border-radius:12px;font-size:24px !important;font-weight:800 !important;background:#F8FAFC;box-shadow:inset 0 1px 0 rgba(255,255,255,0.85);"><div id="posChangeDisplay" style="font-size:22px;font-weight:800;padding:4px 0;margin-right:6px;"></div></div>';
}
h+='<button class="pos-finalize-btn" onclick="posFinalizeSale()" style="width:100%;padding:16px;margin-top:6px;background:linear-gradient(135deg,#3B82F6 0%,#2563EB 30%,#06B6D4 65%,#7C3AED 100%);color:#fff;border:none;border-radius:18px;font-size:18px !important;font-weight:800 !important;min-height:56px;margin-bottom:14px;box-shadow:0 16px 38px rgba(37,99,235,0.50),0 6px 14px rgba(6,182,212,0.30),0 4px 12px rgba(124,58,237,0.25);"><i class="fas fa-check-circle"></i> Finaliser</button>' +
'<button onclick="document.querySelector(\'.pos-steps-nav\').scrollIntoView({behavior:\'smooth\',block:\'start\'})" style="position:fixed;bottom:20px;right:20px;width:70px;height:70px;border-radius:50%;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;border:none;font-size:28px;cursor:pointer;box-shadow:0 4px 15px rgba(0,0,0,0.25);z-index:9999;display:flex;align-items:center;justify-content:center;"><i class="fas fa-arrow-up"></i></button>' +
'</div>';
}
h+='</div></div></div></div>'; c.innerHTML=h;

setStaticBackButtonVisibility(posStep === 2);

if(posStep===1) {
posViewMode = 'categories';
posSelectedCategoryForView = null;
filterProductGrid();
var toolsContainer = document.getElementById('posToolsContainer');
if (toolsContainer) { toolsContainer.style.display = 'flex'; }
}
if(posStep===2) {
setTimeout(function() {
posCalculateChange();
if (posCurrentClient && posCurrentClient.id) {
updateClientCreditDisplay(posCurrentClient.id);
var clearBtn = document.getElementById('posClientClearBtn');
if (clearBtn) clearBtn.style.display = 'flex';
}
}, 200);
}
}

function posNaviguerEtape(etape) { if (etape === 1) posGoToStep1(); else if (etape === 2) posGoToStep2(); }
function posFilterCategory(ca){ if (ca === 'all') retournerCategories(); else selectionnerCategorie(ca); }
function posUpdateDiscountMAD(v){ posDiscountMAD=parseFloat(v)||0; if(posDiscountMAD<0) posDiscountMAD=0; if(isOnPOSPage()) renderPOS(); }
function posUpdateQty(i,ch){ var it=posCart[i]; if(!it) return; var p=posProductsList.find(function(x){ return x.id===it.id; }),nq=it.quantite+ch; if(nq<=0) posCart.splice(i,1); else{ if(p&&p.stock!==undefined&&nq>p.stock){ alert('Max: '+p.stock); return; } it.quantite=nq; } updateCartOnly(); posMultiCarts[posCurrentCartId] = posCart.slice(); posSauvegarderDonneesPanier(posCurrentCartId); posSaveMultiCarts(); }

function posUpdateQtyInput(index, value) {
    var it = posCart[index];
    if (!it) return;

    var newQty = parseInt(value, 10);
    if (isNaN(newQty) || newQty <= 0) {
        if (confirm('Supprimer "' + it.nom + '" du panier ?')) {
            posCart.splice(index, 1);
        } else {
            updateCartOnly();
            return;
        }
    } else {
        var p = posProductsList.find(function(x) { return x.id === it.id; });
        if (p && p.stock !== undefined && newQty > p.stock) {
            alert('⚠️ Stock max : ' + p.stock);
            updateCartOnly();
            return;
        }
        it.quantite = newQty;
    }

    updateCartOnly();
    posMultiCarts[posCurrentCartId] = posCart.slice();
    posSauvegarderDonneesPanier(posCurrentCartId);
    posSaveMultiCarts();
}

function posRemoveItem(i){ posCart.splice(i,1); updateCartOnly(); posMultiCarts[posCurrentCartId] = posCart.slice(); posSauvegarderDonneesPanier(posCurrentCartId); posSaveMultiCarts(); }
function posCalculateTotal(){ var t=0; for(var i=0;i<posCart.length;i++) t+=posCart[i].prixUnitaire*posCart[i].quantite; return t; }


function posGoToStep2(){
posMultiCarts[posCurrentCartId] = posCart.slice();
posSauvegarderDonneesPanier(posCurrentCartId);
posSaveMultiCarts();
posStep = 2; window.posStep = 2;
setStaticBackButtonVisibility(true);
if (posCurrentClient && posCurrentClient.id) updateClientCreditDisplay(posCurrentClient.id);
if (typeof window.resetVoiceQuantityMode === 'function') window.resetVoiceQuantityMode();
if (typeof window.setVoiceMode === 'function') { if (typeof window.lastAddedProductId !== 'undefined') window.lastAddedProductId = null; window.setVoiceMode('payment', '🎤 Mode paiement', null); }
if(isOnPOSPage()) renderPOS();
}

function posGoToStep1(){
posStep = 1; window.posStep = 1;
delete window.posCommandeId; delete window.posVenteId;
setStaticBackButtonVisibility(false);
posCart = posMultiCarts[posCurrentCartId] || [];
window.posCart = posCart;
if (typeof window.setVoiceMode === 'function') window.setVoiceMode('search', '🎤 Recherche vocale active', null);
if (typeof showVoiceResult === 'function') showVoiceResult('↩️ Retour au panier');
var c = document.getElementById('dynamicContent');
if (c && isOnPOSPage()) buildFullPOS(c);
}

function posSetPaymentMethod(m){ if((m==='credit'||m==='partiel')&&(!posCurrentClient||!posCurrentClient.id)){ alert('Client requis'); return; } posPaymentMethod=m; posAmountGiven=0; if(isOnPOSPage()) renderPOS(); }

function posCalculateChange(){
var ai=document.getElementById('posAmountGiven');
var cd=document.getElementById('posChangeDisplay');
if(!ai||!cd) return;
var st=posCalculateTotal(); var t=st-posDiscountMAD;
posAmountGiven=parseFloat(ai.value)||0;
var c=posAmountGiven-t;
if(posAmountGiven>0) {
if(c>=0) cd.innerHTML='<div style="font-size:24px;font-weight:800;color:#16a34a;display:flex;align-items:center;justify-content:flex-start;"><span>✅ Rendu</span><span style="margin-left:12px;margin-right:12px;">'+c.toFixed(2)+' MAD</span></div>';
else cd.innerHTML='<div style="font-size:24px;font-weight:800;color:#ef4444;display:flex;align-items:center;justify-content:flex-start;"><span>❌ Manquant</span><span style="margin-left:12px;margin-right:12px;">'+Math.abs(c).toFixed(2)+' MAD</span></div>';
} else cd.innerHTML='';
}

async function updateClientFidelityAsync(clientId, total, profitTotal) { try { return await forceUpdateClient(clientId, total, profitTotal); } catch(e) { return false; } }

async function posFinalizeSale(){
if(posCart.length === 0){ alert('❌ Le panier est vide. Ajoutez des articles avant de finaliser.'); return; }
if(isFinalizing) return;
var st=posCalculateTotal(), t=st-posDiscountMAD;
if(!posCurrentClient && !posCurrentTable){ posCurrentClient = { id: null, name: 'Passager' }; }
if(posCurrentTable && (posPaymentMethod==='credit'||posPaymentMethod==='partiel')){ alert('Table = espèces uniquement.'); return; }
if((posPaymentMethod==='credit'||posPaymentMethod==='partiel') && !posCurrentClient){ alert('Client requis pour crédit/partiel.'); return; }
if(posPaymentMethod==='espece' || posPaymentMethod==='partiel'){
var amountInput = document.getElementById('posAmountGiven');
var givenAmount = parseFloat(amountInput ? amountInput.value : 0) || 0;
if (givenAmount <= 0) { posAmountGiven = t; if (amountInput) amountInput.value = t.toFixed(2); }
else { posAmountGiven = givenAmount; }
if(posPaymentMethod==='espece' && posAmountGiven < t){ alert('Montant insuffisant.'); return; }
}
isFinalizing=true;
var fb=document.querySelector('.pos-finalize-btn');
if(fb){ fb.disabled=true; fb.textContent='⏳...'; }
var vendeur=document.getElementById('posVendeur').value.trim()||(window.currentUserData?window.currentUserData.userData.prenom+' '+window.currentUserData.userData.nom:'');
try{
var fn=getNextFactureNum(), remaining=0, paid=true, statutPaiement='payé', change=0;
if(posPaymentMethod==='credit'){ paid=false; remaining=t; statutPaiement='crédit'; }
else if(posPaymentMethod==='partiel'){ remaining = t - posAmountGiven; paid = false; statutPaiement='partiel'; change = Math.max(0, posAmountGiven - t); }
else { change = posAmountGiven - t; }
if(posCurrentTable && !posCurrentClient){ paid=false; statutPaiement='en_attente'; remaining=t; }
var profitTotal=0, itemsDetail=posCart.map(function(it){
var pa=it.prixAchat||0, pvn=it.prixVente||0, pp=it.prixPromo||0, pvr=pp>0?pp:pvn, prof=(pvr-pa)*it.quantite;
profitTotal+=prof;
return {id:it.id, nom:it.nom, quantite:it.quantite, prixVente:pvr, prixAchat:pa, prixPromo:pp, profit:prof, sauces:[], interdits:it.interdits||[], epice:it.epice||'Normal', sel:it.sel||'Normal'};
});
var sd={factureNum:fn, items:itemsDetail, subtotal:st, discountMAD:posDiscountMAD, total:t, clientId:posCurrentClient ? posCurrentClient.id : null, clientName:posCurrentClient ? posCurrentClient.name : 'Passager', table:posCurrentTable || null, vendeur:vendeur, paymentMethod:posPaymentMethod, statutPaiement:statutPaiement, amountGiven:posAmountGiven, change:change, paid:paid, remainingAmount:remaining, profitTotal:profitTotal, createdAt:firebase.firestore.FieldValue.serverTimestamp()};
var batch=db.batch(), ventesRef=db.collection('ventes').doc();
batch.set(ventesRef,sd);
if(!paid){ var creditsRef=db.collection('credits').doc(); batch.set(creditsRef,sd); }
if(window.posCommandeId){ batch.update(db.collection('commandes').doc(window.posCommandeId), {statut:'payé', paidAt:firebase.firestore.FieldValue.serverTimestamp(), factureNum:fn}); delete window.posCommandeId; }
if(window.posVenteId){ batch.update(db.collection('ventes').doc(window.posVenteId), {paid:true, statutPaiement:'payé', remainingAmount:0, paidAt:firebase.firestore.FieldValue.serverTimestamp()}); delete window.posVenteId; }
for(var i=0;i<posCart.length;i++){ var it=posCart[i]; batch.update(db.collection('products').doc(it.id), {stock:firebase.firestore.FieldValue.increment(-it.quantite), vendues:firebase.firestore.FieldValue.increment(it.quantite), ca:firebase.firestore.FieldValue.increment(it.prixUnitaire*it.quantite)}); }
await batch.commit();

localStorage.removeItem('posSavedState');

if(posCurrentClient && posCurrentClient.id && paid) { try { await forceUpdateClient(posCurrentClient.id, t, profitTotal); } catch(e) {} }
if (posCurrentClient && posCurrentClient.id) clientCreditsCache[posCurrentClient.id] = undefined;
var venteId = ventesRef.id;

if (typeof window.sendWhatsApp === 'function') {
var originalCloseModal = window.closeModal;
window.closeModal = function() {
posResetCart(); posStep = 1; window.posStep = 1;
if(isOnPOSPage()) renderPOS();
if(navigator.onLine) setTimeout(function(){ CacheDB.sync().catch(function(){}); },500);
window.closeModal = originalCloseModal;
var o = document.getElementById('modalOverlay'); if (o) o.classList.add('hidden');
window.editingId = null;
};
var modalHtml = '<p style="text-align:center;">Voulez-vous envoyer la facture par WhatsApp ?</p><div style="display:flex;justify-content:center;gap:10px;margin-top:15px;"><button class="btn-save" id="whatsappYesBtn">✅ Oui</button><button class="btn-cancel" id="whatsappNoBtn">❌ Non</button></div>';
openModal('📱 Envoyer la facture WhatsApp', modalHtml);
setTimeout(function() {
var yesBtn = document.getElementById('whatsappYesBtn'), noBtn = document.getElementById('whatsappNoBtn');
if (yesBtn) yesBtn.addEventListener('click', function() { window.closeModal = originalCloseModal; closeModal(); if (typeof window.posStopVoiceSearch === 'function') window.posStopVoiceSearch(); window.sendWhatsApp(venteId); setTimeout(function() { posResetCart(); posStep = 1; window.posStep = 1; if(isOnPOSPage()) renderPOS(); if(navigator.onLine) setTimeout(function(){ CacheDB.sync().catch(function(){}); },500); }, 500); });
if (noBtn) noBtn.addEventListener('click', function() { window.closeModal = originalCloseModal; closeModal(); posResetCart(); posStep = 1; window.posStep = 1; if(isOnPOSPage()) renderPOS(); if(navigator.onLine) setTimeout(function(){ CacheDB.sync().catch(function(){}); },500); });
}, 100);
} else {
posResetCart(); posStep = 1; window.posStep = 1;
if(isOnPOSPage()) renderPOS();
if(navigator.onLine) setTimeout(function(){ CacheDB.sync().catch(function(){}); },500);
}
if (typeof CacheDB !== 'undefined' && CacheDB.saveCollection) {
setTimeout(function() { CacheDB.saveCollection('ventes'); CacheDB.saveCollection('products'); CacheDB.saveCollection('clients'); CacheDB.saveCollection('credits'); }, 500);
}
}catch(e){ alert('Erreur: '+e.message); }
finally { isFinalizing=false; if(fb){ fb.disabled=false; fb.innerHTML='<i class="fas fa-check-circle"></i> Finaliser'; } }
}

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
if (document.getElementById('posClientSearchInput')) document.getElementById('posClientSearchInput').value = '';
if (document.getElementById('clientCreditDisplay')) document.getElementById('clientCreditDisplay').style.display = 'none';
if (isOnPOSPage()) renderPOS();
}

// ==================== COMMANDES TABLES (MENU TACTILE) — VUE TABLEAU PRO ====================
var posCommandesTablesList = [];
var posTablesTri = { champ: 'createdAt', ordre: 'desc' };
var posTablesFiltreTable = '';

async function posChargerCommandesTables() {
    try {
        var snap = await db.collection('commandes').get();
        posCommandesTablesList = [];

        snap.forEach(function(doc) {
            var d = doc.data();
            if (d.paid === true) return;
            if (d.statut && d.statut !== 'en_attente') return;
            if (d.source && d.source !== 'menu_tactile') return;

            posCommandesTablesList.push({
                id: doc.id,
                table: String(d.table || '—'),
                clientName: d.clientName || ('Table ' + (d.table || '—')),
                clientPhone: d.clientPhone || '',
                clientAddress: d.clientAddress || '',
                clientEmail: d.clientEmail || '',
                items: d.items || [],
                total: d.total || 0,
                statut: d.statut || 'en_attente',
                source: d.source || 'menu_tactile',
                createdAt: d.createdAt || null,
                nbArticles: (d.items || []).reduce(function(s, it) { return s + (it.quantite || 0); }, 0)
            });
        });

        posCommandesTablesCount = posCommandesTablesList.length;
        posUpdateTablesBadge();
        console.log('📋 Commandes tables chargées:', posCommandesTablesCount);
    } catch (e) {
        console.error('❌ Erreur posChargerCommandesTables:', e);
    }
}

async function posChargerCommandesEnLigneCount() {
    try {
        var snap = await db.collection('commandes').get();
        var count = 0;
        snap.forEach(function(doc) {
            var d = doc.data();
            if (d.paid === true) return;
            if (d.source === 'menu_tactile') return;
            if (d.statut && d.statut !== 'en_attente') return;
            count++;
        });
        posCommandesEnLigneCount = count;
        var badge = document.querySelector('#posEnLigneBtn span');
        if (badge) badge.textContent = count;
    } catch (e) {
        console.warn('⚠️ posChargerCommandesEnLigneCount:', e);
    }
}

function posUpdateTablesBadge() {
    var badge = document.querySelector('#posTablesBtn span');
    if (badge) badge.textContent = posCommandesTablesCount;
}

function posFormatHeure(val) {
    var d = toDate(val);
    if (!d) return '—';
    var h = String(d.getHours()).padStart(2, '0');
    var m = String(d.getMinutes()).padStart(2, '0');
    return h + ':' + m;
}

function posFormatDateHeure(val) {
    var d = toDate(val);
    if (!d) return '—';
    var j = String(d.getDate()).padStart(2, '0');
    var mo = String(d.getMonth() + 1).padStart(2, '0');
    var h = String(d.getHours()).padStart(2, '0');
    var mi = String(d.getMinutes()).padStart(2, '0');
    return j + '/' + mo + ' ' + h + ':' + mi;
}

function posTablesTrier(champ) {
    if (posTablesTri.champ === champ) {
        posTablesTri.ordre = posTablesTri.ordre === 'asc' ? 'desc' : 'asc';
    } else {
        posTablesTri.champ = champ;
        posTablesTri.ordre = champ === 'createdAt' ? 'desc' : 'asc';
    }
    posRenderModalCommandesTables();
}

function posTablesFiltrer(valeur) {
    posTablesFiltreTable = (valeur || '').trim();
    posRenderModalCommandesTables();
}

function posTablesListeTriee() {
    var list = posCommandesTablesList.slice();

    if (posTablesFiltreTable) {
        var q = posTablesFiltreTable.toLowerCase();
        list = list.filter(function(c) {
            return c.table.toLowerCase().indexOf(q) !== -1;
        });
    }

    var champ = posTablesTri.champ;
    var ordre = posTablesTri.ordre === 'asc' ? 1 : -1;

    list.sort(function(a, b) {
        var va, vb;
        if (champ === 'createdAt') {
            va = a.createdAt && a.createdAt.toDate ? a.createdAt.toDate().getTime() : 0;
            vb = b.createdAt && b.createdAt.toDate ? b.createdAt.toDate().getTime() : 0;
        } else if (champ === 'table') {
            va = parseInt(a.table, 10) || 0;
            vb = parseInt(b.table, 10) || 0;
        } else if (champ === 'total') {
            va = a.total || 0;
            vb = b.total || 0;
        } else if (champ === 'nbArticles') {
            va = a.nbArticles || 0;
            vb = b.nbArticles || 0;
        } else {
            va = 0; vb = 0;
        }
        if (va < vb) return -1 * ordre;
        if (va > vb) return 1 * ordre;
        return 0;
    });

    return list;
}

function posAfficherCommandesTables() {
    posChargerCommandesTables().then(function() {
        posRenderModalCommandesTables();
    });
}

function posRenderModalCommandesTables() {
    var list = posTablesListeTriee();
    var totalGeneral = 0;
    list.forEach(function(c) { totalGeneral += (c.total || 0); });

    var h = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
        '<div style="position:relative;">' +
        '<i class="fas fa-search" style="position:absolute;left:10px;top:50%;transform:translateY(-50%);color:#94A3B8;font-size:13px;"></i>' +
        '<input type="text" id="posTablesFilterInput" placeholder="Filtrer par n° table..." value="' + escapeHtml(posTablesFiltreTable) + '" oninput="posTablesFiltrer(this.value)" style="padding:8px 12px 8px 30px;border:2px solid #E2E8F0;border-radius:10px;font-size:0.85rem;font-weight:600;width:180px;outline:none;background:#fff;">' +
        '</div>' +
        '<span style="font-size:0.8rem;color:#64748B;font-weight:700;background:#F1F5F9;padding:6px 12px;border-radius:8px;">' + list.length + ' commande' + (list.length > 1 ? 's' : '') + '</span>' +
        '</div>' +
        '<button onclick="posChargerCommandesTables().then(posRenderModalCommandesTables)" style="background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;border:none;border-radius:10px;padding:8px 14px;font-weight:700;cursor:pointer;font-size:0.8rem;display:flex;align-items:center;gap:6px;"><i class="fas fa-sync-alt"></i> Rafraîchir</button>' +
        '</div>';

    if (list.length === 0) {
        h += '<div style="text-align:center;padding:40px 20px;">' +
            '<i class="fas fa-utensils" style="font-size:3rem;color:#CBD5E1;"></i>' +
            '<p style="color:#94A3B8;margin-top:14px;font-size:1rem;font-weight:600;">Aucune commande en attente</p>' +
            '<p style="color:#94A3B8;font-size:0.85rem;margin-top:6px;">Les commandes passées via le menu tactile apparaîtront ici.</p>' +
            '</div>';
        openModal('🍽️ Commandes Tables', h);
        return;
    }

    h += '<div style="overflow:auto;max-height:60vh;border:1px solid #E2E8F0;border-radius:12px;background:#fff;">';
    h += '<table style="width:100%;border-collapse:collapse;font-size:0.85rem;font-family:Inter,sans-serif;">';

    h += '<thead><tr style="background:linear-gradient(135deg,#0F172A,#1E293B);color:#fff;position:sticky;top:0;z-index:2;">';

    function th(label, champ, align, width) {
        var actif = posTablesTri.champ === champ;
        var fleche = actif ? (posTablesTri.ordre === 'asc' ? ' ▲' : ' ▼') : '';
        var style = 'padding:12px 10px;text-align:left;font-weight:800;font-size:0.78rem;letter-spacing:0.03em;text-transform:uppercase;border-bottom:2px solid #14B8A6;cursor:pointer;user-select:none;white-space:nowrap;' +
            (align ? 'text-align:' + align + ';' : '') +
            (width ? 'width:' + width + ';' : '') +
            (actif ? 'background:rgba(20,184,166,0.25);' : '');
        return '<th style="' + style + '"' + (champ ? ' onclick="posTablesTrier(\'' + champ + '\')"' : '') + '>' + label + fleche + '</th>';
    }

    h += th('N° Table', 'table');
    h += th('Client', null);
    h += th('Heure', 'createdAt');
    h += th('Articles', 'nbArticles');
    h += th('Total', 'total', 'right');
    h += '<th style="padding:12px 10px;text-align:center;font-weight:800;font-size:0.78rem;letter-spacing:0.03em;text-transform:uppercase;border-bottom:2px solid #14B8A6;width:160px;">Actions</th>';
    h += '</tr></thead><tbody>';

    list.forEach(function(cmd, index) {
        var bg = index % 2 === 0 ? '#FFFFFF' : '#F8FAFC';

        var apercu = (cmd.items || []).map(function(it) {
            return (it.quantite || 1) + '× ' + (it.nom || it.name || 'Produit');
        }).join(', ');
        var apercuCourt = apercu.length > 45 ? apercu.substring(0, 45) + '…' : apercu;

        // 🔍 Bloc client : nom + téléphone + adresse + email
        var clientNom = cmd.clientName || 'Passager';
        var clientTel = cmd.clientPhone || '';
        var clientAdresse = cmd.clientAddress || '';
        var clientEmail = cmd.clientEmail || '';

        var clientBlock = '<div style="display:flex;flex-direction:column;gap:3px;">' +
            '<span style="font-weight:800;font-size:0.9rem;color:#07122B;">' + escapeHtml(clientNom) + '</span>' +
            (clientTel ? '<span style="font-size:0.78rem;color:#475569;font-weight:600;"><i class="fas fa-phone" style="color:#10B981;margin-right:4px;font-size:0.7rem;"></i>' + escapeHtml(clientTel) + '</span>' : '') +
            (clientAdresse ? '<span style="font-size:0.75rem;color:#64748B;font-weight:500;"><i class="fas fa-map-marker-alt" style="color:#8B5CF6;margin-right:4px;font-size:0.7rem;"></i>' + escapeHtml(clientAdresse) + '</span>' : '') +
            (clientEmail ? '<span style="font-size:0.75rem;color:#64748B;font-weight:500;"><i class="fas fa-envelope" style="color:#3B82F6;margin-right:4px;font-size:0.7rem;"></i>' + escapeHtml(clientEmail) + '</span>' : '') +
            '</div>';

        h += '<tr style="background:' + bg + ';border-bottom:1px solid #E2E8F0;">';

        h += '<td style="padding:10px;text-align:left;white-space:nowrap;vertical-align:top;">' +
            '<span style="display:inline-flex;align-items:center;gap:6px;background:linear-gradient(135deg,#14B8A6,#0D9488);color:#fff;padding:5px 12px;border-radius:999px;font-weight:900;font-size:0.85rem;box-shadow:0 2px 6px rgba(20,184,166,0.35);">' +
            '<i class="fas fa-utensils" style="font-size:0.75rem;"></i> Table ' + escapeHtml(cmd.table) +
            '</span>' +
            '</td>';

        h += '<td style="padding:10px;vertical-align:top;">' + clientBlock + '</td>';

        h += '<td style="padding:10px;color:#475569;font-weight:600;white-space:nowrap;vertical-align:top;">🕐 ' + posFormatDateHeure(cmd.createdAt) + '</td>';

        h += '<td style="padding:10px;color:#0F172A;vertical-align:top;" title="' + escapeHtml(apercu) + '">' +
            '<div style="display:flex;flex-direction:column;gap:2px;">' +
            '<span style="font-weight:800;font-size:0.9rem;">' + cmd.nbArticles + ' article' + (cmd.nbArticles > 1 ? 's' : '') + '</span>' +
            '<span style="font-size:0.75rem;color:#64748B;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;">' + escapeHtml(apercuCourt) + '</span>' +
            '</div>' +
            '</td>';

        h += '<td style="padding:10px;text-align:right;font-weight:900;color:#2563EB;font-size:0.95rem;white-space:nowrap;font-variant-numeric:tabular-nums;vertical-align:top;">' + (cmd.total || 0).toFixed(2) + ' MAD</td>';

        h += '<td style="padding:10px;text-align:center;white-space:nowrap;vertical-align:top;">' +
            '<div style="display:inline-flex;gap:4px;">' +
            '<button onclick="posOuvrirCommandeTable(\'' + cmd.id + '\')" title="Ouvrir dans le POS" style="background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff;border:none;border-radius:8px;padding:7px 10px;font-weight:700;cursor:pointer;font-size:0.78rem;display:inline-flex;align-items:center;gap:4px;box-shadow:0 2px 6px rgba(37,99,235,0.35);"><i class="fas fa-cash-register"></i> POS</button>' +
            '<button onclick="posMarquerCommandePayee(\'' + cmd.id + '\')" title="Marquer payée" style="background:linear-gradient(135deg,#10B981,#059669);color:#fff;border:none;border-radius:8px;padding:7px 10px;font-weight:700;cursor:pointer;font-size:0.78rem;box-shadow:0 2px 6px rgba(16,185,129,0.35);"><i class="fas fa-check"></i></button>' +
            '<button onclick="posAnnulerCommandeTable(\'' + cmd.id + '\')" title="Annuler" style="background:linear-gradient(135deg,#EF4444,#DC2626);color:#fff;border:none;border-radius:8px;padding:7px 10px;font-weight:700;cursor:pointer;font-size:0.78rem;box-shadow:0 2px 6px rgba(239,68,68,0.35);"><i class="fas fa-times"></i></button>' +
            '</div>' +
            '</td>';

        h += '</tr>';
    });

    h += '</tbody>';

    h += '<tfoot><tr style="background:linear-gradient(135deg,#EFF6FF,#DBEAFE);font-weight:900;">' +
        '<td colspan="4" style="padding:12px 10px;text-align:right;color:#1E293B;font-size:0.85rem;text-transform:uppercase;letter-spacing:0.05em;">Total général (' + list.length + ' commande' + (list.length > 1 ? 's' : '') + ')</td>' +
        '<td style="padding:12px 10px;text-align:right;color:#2563EB;font-size:1.05rem;font-variant-numeric:tabular-nums;">' + totalGeneral.toFixed(2) + ' MAD</td>' +
        '<td></td>' +
        '</tr></tfoot>';

    h += '</table></div>';

    h += '<div style="text-align:right;margin-top:14px;"><button onclick="closeModal()" style="background:#E2E8F0;color:#475569;border:none;border-radius:10px;padding:10px 22px;font-weight:700;cursor:pointer;">Fermer</button></div>';

    openModal('🍽️ Commandes Tables — Menu Tactile', h);

    if (posTablesFiltreTable) {
        setTimeout(function() {
            var inp = document.getElementById('posTablesFilterInput');
            if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
        }, 80);
    }
}

function posOuvrirCommandeTable(commandeId) {
    var cmd = posCommandesTablesList.find(function(c) { return c.id === commandeId; });
    if (!cmd) return;

    posCart = [];
    (cmd.items || []).forEach(function(it) {
        var prod = posProductsList.find(function(p) { return p.id === it.id; });
        var prix = it.prixUnitaire || (prod ? (prod.prixPromo && prod.prixPromo > 0 ? prod.prixPromo : prod.prixVente) : 0);
        posCart.push({
            id: it.id || ('cmd-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
            nom: it.nom || it.name || 'Produit',
            prixUnitaire: prix,
            prixAchat: prod ? (prod.prixAchat || 0) : 0,
            prixPromo: prod ? (prod.prixPromo || 0) : 0,
            prixVente: prod ? (prod.prixVente || 0) : prix,
            quantite: it.quantite || 1,
            categorie: prod ? (prod.categorie || '') : '',
            imageBase64: prod ? (prod.imageBase64 || '') : '',
            sauces: it.sauces || [],
            interdits: it.interdits || [],
            epice: it.epice || 'Normal',
            sel: it.sel || 'Normal'
        });
    });
    window.posCart = posCart;

    posCurrentTable = String(cmd.table || '');
    posCurrentClient = null;
    posPaymentMethod = 'espece';
    posDiscountMAD = 0;
    posAmountGiven = 0;
    posStep = 2;
    window.posStep = 2;
    window.posCommandeId = cmd.id;

    posMultiCarts[posCurrentCartId] = posCart.slice();
    posSauvegarderDonneesPanier(posCurrentCartId);
    posSaveMultiCarts();

    closeModal();
    setStaticBackButtonVisibility(true);
    if (isOnPOSPage()) renderPOS();

    setTimeout(function() {
        if (typeof window.updatePaymentButtons === 'function') window.updatePaymentButtons();
    }, 300);
}

async function posMarquerCommandePayee(commandeId) {
    if (!confirm('Marquer cette commande comme payée ?')) return;
    try {
        await db.collection('commandes').doc(commandeId).update({
            statut: 'payé',
            paid: true,
            paidAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        await posChargerCommandesTables();
        posRenderModalCommandesTables();
    } catch (e) {
        alert('❌ Erreur: ' + e.message);
    }
}

async function posAnnulerCommandeTable(commandeId) {
    if (!confirm('Annuler cette commande ?')) return;
    try {
        await db.collection('commandes').doc(commandeId).delete();
        await posChargerCommandesTables();
        posRenderModalCommandesTables();
    } catch (e) {
        alert('❌ Erreur: ' + e.message);
    }
}

function posToggleVoiceSearch() { if (typeof window.toggleVoiceSearch === 'function') window.toggleVoiceSearch(); else alert('Fonction de recherche vocale non disponible'); }
function updateClearButtonVisibility() { var input = document.getElementById('posSearchInput'); var btn = document.getElementById('posSearchClearBtn'); if (input && btn) btn.style.display = (input.value && input.value.length > 0) ? 'flex' : 'none'; }
function goBackToPOS(){ if(window.currentUserData&&(window.currentUserData.userData.role==='caissier'||window.currentUserData.userData.role==='admin')){ if(posCart.length>0&&posStep===1){ if(!confirm('⚠️ '+posCart.length+' article(s) dans le panier. Garder ?')) posResetCart(); } navigateTo('pos'); } }

function posAjouterNouveauClient() {
    var modalHtml = `<div style="padding:10px;"><h3 style="margin-bottom:15px;font-size:1.3rem;display:flex;align-items:center;gap:10px;"><i class="fas fa-user-plus" style="color:#14B8A6;"></i> Ajouter un nouveau client</h3><p style="color:#64748b;font-size:0.9rem;margin-bottom:15px;">Remplissez les informations ci-dessous. Seuls le nom et prénom sont obligatoires.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;"><div><label style="font-weight:600;font-size:0.85rem;display:block;margin-bottom:4px;">Prénom *</label><input type="text" id="posNewClientPrenom" placeholder="Prénom" style="width:100%;padding:12px;border:2px solid #e2e8f0;border-radius:8px;font-size:1rem;"></div><div><label style="font-weight:600;font-size:0.85rem;display:block;margin-bottom:4px;">Nom *</label><input type="text" id="posNewClientNom" placeholder="Nom" style="width:100%;padding:12px;border:2px solid #e2e8f0;border-radius:8px;font-size:1rem;"></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px;"><div><label style="font-weight:600;font-size:0.85rem;display:block;margin-bottom:4px;">Téléphone</label><input type="text" id="posNewClientTelephone" placeholder="Téléphone" style="width:100%;padding:12px;border:2px solid #e2e8f0;border-radius:8px;font-size:1rem;"></div><div><label style="font-weight:600;font-size:0.85rem;display:block;margin-bottom:4px;">Email</label><input type="email" id="posNewClientEmail" placeholder="Email" style="width:100%;padding:12px;border:2px solid #e2e8f0;border-radius:8px;font-size:1rem;"></div></div><div style="margin-top:10px;"><label style="font-weight:600;font-size:0.85rem;display:block;margin-bottom:4px;">Adresse</label><input type="text" id="posNewClientAdresse" placeholder="Adresse" style="width:100%;padding:12px;border:2px solid #e2e8f0;border-radius:8px;font-size:1rem;"></div><div style="display:flex;gap:12px;justify-content:flex-end;margin-top:18px;"><button class="btn-cancel" onclick="closeModal()" style="padding:12px 24px;border:none;border-radius:8px;cursor:pointer;font-weight:600;font-size:1rem;background:#e2e8f0;">Annuler</button><button id="posConfirmNewClientBtn" style="background:#14B8A6;color:#fff;border:none;border-radius:8px;padding:12px 28px;cursor:pointer;font-weight:700;font-size:1rem;display:flex;align-items:center;gap:8px;"><i class="fas fa-check"></i> Ajouter</button></div></div>`;
    openModal('➕ Nouveau client', modalHtml);
    setTimeout(function() { var prenomInput = document.getElementById('posNewClientPrenom'); if (prenomInput) prenomInput.focus(); }, 300);
    document.getElementById('posConfirmNewClientBtn').addEventListener('click', function() { posConfirmerAjoutClient(); });
    ['posNewClientPrenom', 'posNewClientNom', 'posNewClientTelephone', 'posNewClientEmail', 'posNewClientAdresse'].forEach(function(id) { var input = document.getElementById(id); if (input) input.addEventListener('keydown', function(e) { if (e.key === 'Enter') posConfirmerAjoutClient(); }); });
}

async function posConfirmerAjoutClient() {
    var prenom = document.getElementById('posNewClientPrenom'); var nom = document.getElementById('posNewClientNom');
    var telephone = document.getElementById('posNewClientTelephone'); var email = document.getElementById('posNewClientEmail'); var adresse = document.getElementById('posNewClientAdresse');
    var prenomVal = prenom ? prenom.value.trim() : ''; var nomVal = nom ? nom.value.trim() : ''; var telephoneVal = telephone ? telephone.value.trim() : ''; var emailVal = email ? email.value.trim() : ''; var adresseVal = adresse ? adresse.value.trim() : '';
    if (!prenomVal || !nomVal) { alert('❌ Veuillez saisir le prénom et le nom.'); if (!prenomVal && prenom) prenom.focus(); else if (!nomVal && nom) nom.focus(); return; }
    try {
        var existing = posAllClients.find(function(c) { return (c.nom || '').toLowerCase() === nomVal.toLowerCase() && (c.prenom || '').toLowerCase() === prenomVal.toLowerCase(); });
        if (existing) { alert('⚠️ Ce client existe déjà : ' + prenomVal + ' ' + nomVal); closeModal(); posCurrentClient = { id: existing.id, name: existing.nom + ' ' + existing.prenom }; var input = document.getElementById('posClientSearchInput'); if (input) input.value = posCurrentClient.name; clientCreditsCache[existing.id] = undefined; updateClientCreditDisplay(existing.id); updatePaymentButtons(); if (isOnPOSPage()) renderPOS(); return; }
        var newClientData = { nom: nomVal, prenom: prenomVal, telephone: telephoneVal || '', email: emailVal || '', adresse: adresseVal || '', username: '', genre: '', whatsapp: '', facebook: '', instagram: '', ca: 0, profit: 0, pointsFidelite: 0, allergies: [], aime: [], deteste: [], description: '', createdAt: firebase.firestore.FieldValue.serverTimestamp() };
        var docRef = await db.collection('clients').add(newClientData);
        var newClient = { id: docRef.id, nom: nomVal, prenom: prenomVal, telephone: telephoneVal || '', email: emailVal || '', adresse: adresseVal || '', username: '', genre: '', whatsapp: '', facebook: '', instagram: '', ca: 0, profit: 0, pointsFidelite: 0, allergies: [], aime: [], deteste: [], description: '' };
        posAllClients.push(newClient); posFilteredClients.push(newClient);
        if (window.allClientsData) window.allClientsData.push(newClient);
        if (typeof CacheDB !== 'undefined' && CacheDB.set) CacheDB.set('clients', docRef.id, newClient);
        if (typeof CacheDB !== 'undefined' && CacheDB.saveCollection) setTimeout(function() { CacheDB.saveCollection('clients'); }, 500);
        posCurrentClient = { id: docRef.id, name: nomVal + ' ' + prenomVal };
        var input = document.getElementById('posClientSearchInput'); if (input) input.value = posCurrentClient.name;
        clientCreditsCache[docRef.id] = undefined;
        updateClientCreditDisplay(docRef.id); updatePaymentButtons();
        closeModal();
        if (isOnPOSPage()) renderPOS();
    } catch(e) { alert('❌ Erreur lors de l\'ajout du client: ' + e.message); }
}


function corrigerDispositionMobile() {
if (window.innerWidth <= 700) {
var row = document.querySelector('.pos-row');
var produits = document.querySelector('.pos-products-panel');
var panier = document.querySelector('.pos-cart-panel');
if (row && produits && panier) {
row.style.display = 'flex'; row.style.flexDirection = 'column'; row.style.flexWrap = 'nowrap';
produits.style.width = '100%'; produits.style.maxWidth = '100%'; produits.style.minWidth = '100%'; produits.style.height = 'auto'; produits.style.minHeight = '300px'; produits.style.maxHeight = '60vh'; produits.style.flex = '1';
panier.style.width = '100%'; panier.style.maxWidth = '100%'; panier.style.minWidth = '100%'; panier.style.height = 'auto'; panier.style.minHeight = '150px'; panier.style.maxHeight = '35vh'; panier.style.marginTop = '4px'; panier.style.position = 'static';
}
}
}

var ancienBuildFullPOS = window.buildFullPOS;
window.buildFullPOS = function(c) { ancienBuildFullPOS(c); setTimeout(corrigerDispositionMobile, 100); };
window.addEventListener('load', corrigerDispositionMobile);
window.addEventListener('resize', corrigerDispositionMobile);

window.posCart=posCart; window.posStep=posStep; window.posProductsList=posProductsList; window.posAllClients=posAllClients; window.posCurrentClient=posCurrentClient; window.posCurrentTable=posCurrentTable; window.posDiscountMAD=posDiscountMAD; window.posAmountGiven=posAmountGiven; window.posPaymentMethod=posPaymentMethod; window.posResetCart=posResetCart; window.posAddToCartOrOpenOptions=posAddToCartOrOpenOptions; window.posSetPaymentMethod=posSetPaymentMethod; window.posCalculateTotal=posCalculateTotal; window.posFinalizeSale=posFinalizeSale; window.posGoToStep2=posGoToStep2; window.posGoToStep1=posGoToStep1; window.posSearchProducts=posSearchProducts; window.clearPosSearch=clearPosSearch

; window.clearClientSearch=clearClientSearch; window.updateClearButtonVisibility=updateClearButtonVisibility; window.updateCartOnly=updateCartOnly; window.renderPOS=renderPOS; window.updatePaymentButtons=updatePaymentButtons; window.loadMoreProducts=loadMoreProducts; window.loadClientCredits=loadClientCredits; window.updateClientCreditDisplay=updateClientCreditDisplay; window.posCalculateChange=posCalculateChange; window.posUpdateQtyInput=posUpdateQtyInput; window.onProductAdded=window.onProductAdded||function(pid){ console.log('Produit ajouté:',pid); };
window.posNaviguerEtape = posNaviguerEtape;
window.buildFullPOS = buildFullPOS;
window.decrementerIngredientsStock = decrementerIngredientsStock;
window.afficherCategories = afficherCategories;
window.selectionnerCategorie = selectionnerCategorie;
window.retournerCategories = retournerCategories;
window.posFilterCategory = posFilterCategory;
window.posViewMode = posViewMode;
window.posSelectedCategoryForView = posSelectedCategoryForView;
window.posToggleTools = posToggleTools;
window.posToolsVisible = posToolsVisible;
window.applyDynamicContentScroll = applyDynamicContentScroll;
window.forceUpdateClient = forceUpdateClient;
window.corrigerDispositionMobile = corrigerDispositionMobile;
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
window.posAjouterNouveauClient = posAjouterNouveauClient;
window.posConfirmerAjoutClient = posConfirmerAjoutClient;

// ===== NOUVEAUX EXPORTS : Commandes Tables (Menu Tactile) =====
window.posChargerCommandesTables = posChargerCommandesTables;
window.posChargerCommandesEnLigneCount = posChargerCommandesEnLigneCount;
window.posAfficherCommandesTables = posAfficherCommandesTables;
window.posRenderModalCommandesTables = posRenderModalCommandesTables;
window.posOuvrirCommandeTable = posOuvrirCommandeTable;
window.posMarquerCommandePayee = posMarquerCommandePayee;
window.posAnnulerCommandeTable = posAnnulerCommandeTable;
window.posTablesTrier = posTablesTrier;
window.posTablesFiltrer = posTablesFiltrer;
window.posTablesListeTriee = posTablesListeTriee;
window.posUpdateTablesBadge = posUpdateTablesBadge;
window.posFormatHeure = posFormatHeure;
window.posFormatDateHeure = posFormatDateHeure;

console.log('🚀 E-SOLUTION - POS chargé (v30)');
console.log('✅ Cartes produits modernes & responsive (3 col mobile / 4 tablette / auto-fill desktop)');
console.log('✅ Design 2026 complet');


// ==================== 🎨 BLOC STYLE 2026 ====================
(function injectPosDesign2026() {
    var STYLE_ID = 'pos-design-2026';
    if (document.getElementById(STYLE_ID)) return;

    if (!document.getElementById('pos-design-2026-fonts')) {
        var l1 = document.createElement('link');
        l1.rel = 'preconnect'; l1.href = 'https://fonts.googleapis.com';
        document.head.appendChild(l1);
        var l2 = document.createElement('link');
        l2.rel = 'preconnect'; l2.href = 'https://fonts.gstatic.com'; l2.crossOrigin = 'anonymous';
        document.head.appendChild(l2);
        var l3 = document.createElement('link');
        l3.id = 'pos-design-2026-fonts'; l3.rel = 'stylesheet';
        l3.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Manrope:wght@600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap';
        document.head.appendChild(l3);
    }

    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = `
    /* ==================== FOND UNIQUE BLANC SUR TOUTE LA PAGE ==================== */
    .pos-container {
        --p-ink: #07122B;
        --p-ink-2: #1E293B;
        --p-ink-3: #475569;
        --p-ink-muted: #94A3B8;
        --p-blue: #2563EB;
        --p-blue-2: #1D4ED8;
        --p-blue-3: #3B82F6;
        --p-cyan: #06B6D4;
        --p-violet: #7C3AED;
        --p-red: #EF4444;
        --p-green: #10B981;
        --p-amber: #F59E0B;
        --p-bg: #FFFFFF;
        --p-card: #FFFFFF;
        --p-line: #E5E7EB;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
        color: var(--p-ink) !important;
        background: #FFFFFF !important;
        letter-spacing: -0.01em !important;
        gap: 8px !important;
        padding: 12px !important;
        border-radius: 0 !important;
        min-height: 100vh !important;
    }
    .pos-container .pos-row { gap: 8px !important; }

    /* ==================== SUPPRESSION DES CADRES BLANCS INDIVIDUELS ==================== */
    .pos-container .pos-top-bar,
    .pos-container .pos-steps-nav,
    .pos-container .pos-tables-enligne-bar,
    .pos-container .pos-multi-carts-bar,
    .pos-container .pos-products-panel,
    .pos-container .pos-cart-panel {
        background: #FFFFFF !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
    }

    /* ==================== ESPACEMENTS PROPRES SANS BORDURES ==================== */
    .pos-container .pos-top-bar {
        padding: 10px 12px !important;
        margin-bottom: 4px !important;
        min-height: 72px !important;
        overflow: visible !important;
        align-items: center !important;
    }

    .pos-container .pos-multi-carts-bar {
        padding: 8px 12px !important;
        margin-bottom: 6px !important;
        border-top: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-bottom: 1px solid rgba(15, 23, 42, 0.06) !important;
    }

    .pos-container .pos-products-panel {
        padding: 12px !important;
        min-height: 350px !important;
        max-height: 80vh !important;
    }

    .pos-container .pos-cart-panel {
        padding: 12px !important;
        margin-top: 0 !important;
    }

    /* ==================== BARRE STEPS — SANS FOND (juste les pastilles) ==================== */
    .pos-container .pos-steps-nav {
        padding: 0 !important;
        gap: 8px !important;
        align-items: center !important;
    }

    .pos-container .pos-step {
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        font-weight: 800 !important;
        border-radius: 999px !important;
        transition: all 0.25s cubic-bezier(0.4,0,0.2,1) !important;
        letter-spacing: -0.01em !important;
    }

    .pos-container .pos-step.active {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 55%, #1D4ED8 100%) !important;
        color: #FFFFFF !important;
        box-shadow: 0 8px 18px rgba(37,99,235,0.45), inset 0 1px 0 rgba(255,255,255,0.40), inset 0 -1px 0 rgba(0,0,0,0.10) !important;
    }

    .pos-container .pos-step .step-number {
        background: rgba(255,255,255,0.28) !important;
        color: #FFFFFF !important;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.50) !important;
    }

    .pos-container .pos-step:not(.active) .step-number {
        background: linear-gradient(135deg, #DBEAFE, #BFDBFE) !important;
        color: #2563EB !important;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.90), 0 1px 3px rgba(37,99,235,0.20) !important;
    }

    /* ==================== PANIER — SANS FOND (juste les items) ==================== */
    .pos-container .pos-cart-items {
        background: transparent !important;
        padding: 4px 0 !important;
    }

    .pos-container #posToolsContainer {
        background: transparent !important;
        padding: 8px 0 !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        border-bottom: 1px solid rgba(15, 23, 42, 0.06) !important;
    }

    .pos-container #posSearchInput {
        font-family: 'Inter', sans-serif !important;
        font-weight: 600 !important;
        color: var(--p-ink) !important;
    }

    .pos-container #posSearchInput::placeholder {
        color: var(--p-ink-muted) !important;
        font-weight: 500 !important;
    }

    .pos-container #posMicBtn {
        background: #FFFFFF !important;
        color: #2563EB !important;
        border: 1px solid rgba(15, 23, 42, 0.08) !important;
        box-shadow: 0 2px 6px rgba(15,23,42,0.06) !important;
        transition: all 0.22s ease !important;
    }

    .pos-container #posMicBtn:hover {
        background: linear-gradient(135deg, #3B82F6, #2563EB) !important;
        color: #FFFFFF !important;
        transform: translateY(-2px) !important;
        box-shadow: 0 8px 20px rgba(37,99,235,0.45) !important;
    }

    .pos-container .pos-products-grid {
        gap: 8px !important;
        padding: 4px !important;
        background: transparent !important;
    }

    .pos-container .pos-category-card {
        background: linear-gradient(160deg, #FFFFFF 0%, #F8FBFF 100%) !important;
        border: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-radius: 18px !important;
        box-shadow: 0 2px 8px rgba(15,23,42,0.04), inset 0 1px 0 rgba(255,255,255,0.95) !important;
        transition: all 0.30s cubic-bezier(0.4,0,0.2,1) !important;
        padding: 12px 10px !important;
    }

    .pos-container .pos-category-card:hover {
        transform: translateY(-4px) !important;
        box-shadow: 0 16px 32px rgba(37,99,235,0.18), 0 4px 12px rgba(37,99,235,0.10), inset 0 1px 0 rgba(255,255,255,0.95) !important;
        border-color: rgba(37,99,235,0.25) !important;
    }

    .pos-container .pos-category-card.active {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 55%, #1D4ED8 100%) !important;
        color: #FFFFFF !important;
        box-shadow: 0 12px 28px rgba(37,99,235,0.45), inset 0 1px 0 rgba(255,255,255,0.30) !important;
        border-color: transparent !important;
    }

    .pos-container .pos-category-card.active span { color: #FFFFFF !important; opacity: 0.95 !important; }

    .pos-container .pos-product-card {
        position: relative !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: flex-start !important;
        background: #FFFFFF !important;
        border: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-radius: 16px !important;
        padding: 8px 6px !important;
        cursor: pointer !important;
        transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1) !important;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04) !important;
        overflow: hidden !important;
        min-height: 150px !important;
    }

    .pos-container .pos-product-card:hover {
        transform: translateY(-4px) !important;
        box-shadow: 0 12px 28px rgba(37, 99, 235, 0.18), 0 4px 12px rgba(37, 99, 235, 0.10) !important;
        border-color: rgba(37, 99, 235, 0.25) !important;
    }

    .pos-container .pos-product-card:active {
        transform: translateY(-1px) scale(0.98) !important;
    }

    .pos-container .pos-product-card.pos-out-of-stock {
        opacity: 0.55 !important;
        filter: grayscale(0.5) !important;
        cursor: not-allowed !important;
    }

    .pos-container .pos-product-img {
        border-radius: 12px !important;
        overflow: hidden !important;
        background: linear-gradient(135deg, #F1F5F9, #E2E8F0) !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        flex-shrink: 0 !important;
        box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.05) !important;
    }

    .pos-container .pos-product-name {
        font-family: 'Inter', sans-serif !important;
        font-weight: 700 !important;
        color: #0F172A !important;
        line-height: 1.3 !important;
        text-align: center !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        display: -webkit-box !important;
        -webkit-line-clamp: 2 !important;
        -webkit-box-orient: vertical !important;
        width: 100% !important;
    }

    .pos-container .pos-product-price {
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        gap: 1px !important;
        width: 100% !important;
        font-family: 'Manrope', 'Inter', sans-serif !important;
        font-weight: 800 !important;
        color: #2563EB !important;
        font-variant-numeric: tabular-nums !important;
        letter-spacing: -0.02em !important;
    }

    .pos-container .pos-cart-header { background: transparent !important; border: none !important; padding: 8px 0 !important; }

    .pos-container .pos-cart-header h3 {
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        font-weight: 800 !important;
        color: var(--p-ink) !important;
        gap: 8px !important;
    }

    .pos-container .pos-cart-header h3 i { color: #2563EB !important; }

    .pos-container .pos-cart-badge {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%) !important;
        color: #FFFFFF !important;
        box-shadow: 0 4px 12px rgba(37,99,235,0.45) !important;
    }

    .pos-container .pos-cart-item {
        background: transparent !important;
        border: none !important;
        border-bottom: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        transition: background 0.22s ease !important;
        padding: 10px 4px !important;
    }

    .pos-container .pos-cart-item:hover {
        background: rgba(239, 246, 255, 0.5) !important;
        transform: none !important;
    }

    .pos-container .pos-cart-item-name {
        font-family: 'Inter', sans-serif !important;
        font-weight: 800 !important;
        color: var(--p-ink) !important;
        letter-spacing: -0.01em !important;
    }

    .pos-container .pos-cart-item-total {
        font-family: 'Manrope', 'Inter', sans-serif !important;
        font-variant-numeric: tabular-nums !important;
        color: var(--p-blue) !important;
        font-weight: 900 !important;
    }

    .pos-container .pos-qty-btn {
        background: linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%) !important;
        color: #1D4ED8 !important;
        border: none !important;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.85), 0 2px 6px rgba(37,99,235,0.14) !important;
        transition: all 0.22s cubic-bezier(0.4,0,0.2,1) !important;
    }

    .pos-container .pos-qty-btn:hover {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%) !important;
        color: #FFFFFF !important;
        transform: scale(1.10) !important;
        box-shadow: 0 8px 20px rgba(37,99,235,0.50) !important;
    }

    .pos-container .pos-qty-btn:active { transform: scale(0.92) !important; }

    .pos-container .pos-qty-value { color: var(--p-ink) !important; font-family: 'Manrope', sans-serif !important; }

    .pos-container .pos-remove-btn {
        background: linear-gradient(135deg, #FEF2F2 0%, #FEE2E2 100%) !important;
        color: #EF4444 !important;
        border: none !important;
        border-radius: 10px !important;
        box-shadow: 0 2px 6px rgba(239,68,68,0.18), inset 0 1px 0 rgba(255,255,255,0.70) !important;
        transition: all 0.22s cubic-bezier(0.4,0,0.2,1) !important;
    }

    .pos-container .pos-remove-btn:hover {
        background: linear-gradient(135deg, #EF4444 0%, #DC2626 100%) !important;
        color: #FFFFFF !important;
        transform: scale(1.10) !important;
        box-shadow: 0 8px 20px rgba(239,68,68,0.50) !important;
    }

    .pos-container .pos-cart-total-row {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 55%, #7C3AED 100%) !important;
        color: #FFFFFF !important;
        border-radius: 18px !important;
        padding: 16px 22px !important;
        border: none !important;
        box-shadow: 0 14px 32px rgba(37,99,235,0.45), inset 0 1px 0 rgba(255,255,255,0.30) !important;
    }

    .pos-container .pos-cart-total-row span:first-child {
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        color: rgba(255,255,255,0.95) !important;
        font-weight: 800 !important;
        text-transform: uppercase !important;
        letter-spacing: 0.10em !important;
    }

    .pos-container .pos-cart-total-row span:last-child {
        font-family: 'Manrope', 'Inter', sans-serif !important;
        color: #FFFFFF !important;
        font-weight: 900 !important;
        letter-spacing: -0.03em !important;
        font-variant-numeric: tabular-nums !important;
        text-shadow: 0 2px 8px rgba(0,0,0,0.18) !important;
    }

    .pos-container .pos-validate-btn,
    .pos-container .pos-finalize-btn {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 30%, #06B6D4 65%, #7C3AED 100%) !important;
        color: #FFFFFF !important;
        border: none !important;
        border-radius: 18px !important;
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        font-weight: 800 !important;
        min-height: 56px !important;
        padding: 16px 22px !important;
        font-size: 18px !important;
        letter-spacing: 0.01em !important;
        box-shadow: 0 16px 38px rgba(37,99,235,0.50), 0 6px 14px rgba(6,182,212,0.30), 0 4px 12px rgba(124,58,237,0.25), inset 0 1px 0 rgba(255,255,255,0.40) !important;
        transition: all 0.28s cubic-bezier(0.4,0,0.2,1) !important;
        position: relative !important;
        overflow: hidden !important;
    }

    .pos-container .pos-validate-btn:hover:not(:disabled),
    .pos-container .pos-finalize-btn:hover:not(:disabled) {
        transform: translateY(-2px) !important;
        box-shadow: 0 22px 48px rgba(37,99,235,0.60), 0 8px 18px rgba(124,58,237,0.35), inset 0 1px 0 rgba(255,255,255,0.45) !important;
    }

    .pos-container .pos-validate-btn:disabled,
    .pos-container .pos-finalize-btn:disabled {
        background: #E5E7EB !important;
        color: #94A3B8 !important;
        box-shadow: none !important;
    }

    .pos-container .pos-payment-btn {
        background: #F8FAFC !important;
        color: #475569 !important;
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        font-weight: 800 !important;
        border: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-radius: 14px !important;
        box-shadow: none !important;
        transition: all 0.22s cubic-bezier(0.4,0,0.2,1) !important;
    }

    .pos-container .pos-payment-btn:hover:not(:disabled) {
        transform: translateY(-2px) !important;
        background: #FFFFFF !important;
        color: #0F172A !important;
        box-shadow: 0 8px 20px rgba(37,99,235,0.18) !important;
    }

    .pos-container .pos-payment-btn.active {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 60%, #1D4ED8 100%) !important;
        color: #FFFFFF !important;
        border-color: transparent !important;
        box-shadow: 0 10px 24px rgba(37,99,235,0.45), inset 0 1px 0 rgba(255,255,255,0.30) !important;
    }

    .pos-container #posCreditBtn.active {
        background: linear-gradient(135deg, #F59E0B 0%, #D97706 60%, #B45309 100%) !important;
        box-shadow: 0 10px 24px rgba(245,158,11,0.48), inset 0 1px 0 rgba(255,255,255,0.30) !important;
    }

    .pos-container #posPartielBtn.active {
        background: linear-gradient(135deg, #8B5CF6 0%, #7C3AED 60%, #6D28D9 100%) !important;
        box-shadow: 0 10px 24px rgba(124,58,237,0.48), inset 0 1px 0 rgba(255,255,255,0.30) !important;
    }

    .pos-container .pos-payment-form input,
    .pos-container .pos-payment-form select {
        font-family: 'Inter', sans-serif !important;
        color: var(--p-ink) !important;
        background: #F8FAFC !important;
        border: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-radius: 14px !important;
        box-shadow: none !important;
        transition: all 0.22s ease !important;
    }

    .pos-container .pos-payment-form input:focus,
    .pos-container .pos-payment-form select:focus {
        background: #FFFFFF !important;
        outline: none !important;
        border-color: rgba(37,99,235,0.40) !important;
        box-shadow: 0 0 0 3px rgba(37,99,235,0.15) !important;
    }

    .pos-container .pos-products-grid::-webkit-scrollbar,
    .pos-container .pos-cart-items::-webkit-scrollbar,
    .pos-container .pos-payment-form::-webkit-scrollbar { width: 8px; height: 8px; }

    .pos-container .pos-products-grid::-webkit-scrollbar-thumb,
    .pos-container .pos-cart-items::-webkit-scrollbar-thumb,
    .pos-container .pos-payment-form::-webkit-scrollbar-thumb {
        background: linear-gradient(135deg, #93C5FD 0%, #3B82F6 100%) !important;
        border-radius: 999px !important;
    }

    .pos-container button:focus-visible,
    .pos-container input:focus-visible {
        outline: 2px solid #3B82F6 !important;
        outline-offset: 2px !important;
    }

    /* ==================== RESPONSIVE MOBILE ==================== */
    @media (max-width: 700px) {
        .pos-container {
            padding: 8px !important;
        }
        .pos-container .pos-top-bar {
            padding: 8px !important;
            min-height: 68px !important;
        }
        .pos-container .pos-products-panel {
            padding: 8px !important;
        }
        .pos-container .pos-cart-panel {
            padding: 8px !important;
        }
    }
    `;
    document.head.appendChild(s);
    console.log('🎨 [POS] Design 2026 injecté — logique 100% intacte');
})();

function corrigerDispositionMobile() {
if (window.innerWidth <= 700) {
var row = document.querySelector('.pos-row');
var produits = document.querySelector('.pos-products-panel');
var panier = document.querySelector('.pos-cart-panel');
if (row && produits && panier) {
row.style.display = 'flex'; row.style.flexDirection = 'column'; row.style.flexWrap = 'nowrap';
produits.style.width = '100%'; produits.style.maxWidth = '100%'; produits.style.minWidth = '100%'; produits.style.height = 'auto'; produits.style.minHeight = '300px'; produits.style.maxHeight = '60vh'; produits.style.flex = '1';
panier.style.width = '100%'; panier.style.maxWidth = '100%'; panier.style.minWidth = '100%'; panier.style.height = 'auto'; panier.style.minHeight = '150px'; panier.style.maxHeight = '35vh'; panier.style.marginTop = '4px'; panier.style.position = 'static';
}
}
}

var ancienBuildFullPOS = window.buildFullPOS;
window.buildFullPOS = function(c) { ancienBuildFullPOS(c); setTimeout(corrigerDispositionMobile, 100); };
window.addEventListener('load', corrigerDispositionMobile);
window.addEventListener('resize', corrigerDispositionMobile);

window.posCart=posCart; window.posStep=posStep; window.posProductsList=posProductsList; window.posAllClients=posAllClients; window.posCurrentClient=posCurrentClient; window.posCurrentTable=posCurrentTable; window.posDiscountMAD=posDiscountMAD; window.posAmountGiven=posAmountGiven; window.posPaymentMethod=posPaymentMethod; window.posResetCart=posResetCart; window.posAddToCartOrOpenOptions=posAddToCartOrOpenOptions; window.posSetPaymentMethod=posSetPaymentMethod; window.posCalculateTotal=posCalculateTotal; window.posFinalizeSale=posFinalizeSale; window.posGoToStep2=posGoToStep2; window.posGoToStep1=posGoToStep1; window.posSearchProducts=posSearchProducts; window.clearPosSearch=clearPosSearch

; window.clearClientSearch=clearClientSearch; window.updateClearButtonVisibility=updateClearButtonVisibility; window.updateCartOnly=updateCartOnly; window.renderPOS=renderPOS; window.updatePaymentButtons=updatePaymentButtons; window.loadMoreProducts=loadMoreProducts; window.loadClientCredits=loadClientCredits; window.updateClientCreditDisplay=updateClientCreditDisplay; window.posCalculateChange=posCalculateChange; window.posUpdateQtyInput=posUpdateQtyInput; window.onProductAdded=window.onProductAdded||function(pid){ console.log('Produit ajouté:',pid); };
window.posNaviguerEtape = posNaviguerEtape;
window.buildFullPOS = buildFullPOS;
window.decrementerIngredientsStock = decrementerIngredientsStock;
window.afficherCategories = afficherCategories;
window.selectionnerCategorie = selectionnerCategorie;
window.retournerCategories = retournerCategories;
window.posFilterCategory = posFilterCategory;
window.posViewMode = posViewMode;
window.posSelectedCategoryForView = posSelectedCategoryForView;
window.posToggleTools = posToggleTools;
window.posToolsVisible = posToolsVisible;
window.applyDynamicContentScroll = applyDynamicContentScroll;
window.forceUpdateClient = forceUpdateClient;
window.corrigerDispositionMobile = corrigerDispositionMobile;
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
window.posAjouterNouveauClient = posAjouterNouveauClient;
window.posConfirmerAjoutClient = posConfirmerAjoutClient;

// ===== NOUVEAUX EXPORTS : Commandes Tables (Menu Tactile) =====
window.posChargerCommandesTables = posChargerCommandesTables;
window.posChargerCommandesEnLigneCount = posChargerCommandesEnLigneCount;
window.posAfficherCommandesTables = posAfficherCommandesTables;
window.posRenderModalCommandesTables = posRenderModalCommandesTables;
window.posOuvrirCommandeTable = posOuvrirCommandeTable;
window.posMarquerCommandePayee = posMarquerCommandePayee;
window.posAnnulerCommandeTable = posAnnulerCommandeTable;
window.posTablesTrier = posTablesTrier;
window.posTablesFiltrer = posTablesFiltrer;
window.posTablesListeTriee = posTablesListeTriee;
window.posUpdateTablesBadge = posUpdateTablesBadge;
window.posFormatHeure = posFormatHeure;
window.posFormatDateHeure = posFormatDateHeure;

console.log('🚀 E-SOLUTION - POS chargé (v30)');
console.log('✅ Cartes produits modernes & responsive (3 col mobile / 4 tablette / auto-fill desktop)');
console.log('✅ Design 2026 complet');


// ==================== 🎨 BLOC STYLE 2026 ====================
(function injectPosDesign2026() {
    var STYLE_ID = 'pos-design-2026';
    if (document.getElementById(STYLE_ID)) return;

    if (!document.getElementById('pos-design-2026-fonts')) {
        var l1 = document.createElement('link');
        l1.rel = 'preconnect'; l1.href = 'https://fonts.googleapis.com';
        document.head.appendChild(l1);
        var l2 = document.createElement('link');
        l2.rel = 'preconnect'; l2.href = 'https://fonts.gstatic.com'; l2.crossOrigin = 'anonymous';
        document.head.appendChild(l2);
        var l3 = document.createElement('link');
        l3.id = 'pos-design-2026-fonts'; l3.rel = 'stylesheet';
        l3.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Manrope:wght@600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap';
        document.head.appendChild(l3);
    }

    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = `
    /* ==================== FOND UNIQUE BLANC SUR TOUTE LA PAGE ==================== */
    .pos-container {
        --p-ink: #07122B;
        --p-ink-2: #1E293B;
        --p-ink-3: #475569;
        --p-ink-muted: #94A3B8;
        --p-blue: #2563EB;
        --p-blue-2: #1D4ED8;
        --p-blue-3: #3B82F6;
        --p-cyan: #06B6D4;
        --p-violet: #7C3AED;
        --p-red: #EF4444;
        --p-green: #10B981;
        --p-amber: #F59E0B;
        --p-bg: #FFFFFF;
        --p-card: #FFFFFF;
        --p-line: #E5E7EB;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
        color: var(--p-ink) !important;
        background: #FFFFFF !important;
        letter-spacing: -0.01em !important;
        gap: 8px !important;
        padding: 12px !important;
        border-radius: 0 !important;
        min-height: 100vh !important;
    }
    .pos-container .pos-row { gap: 8px !important; }

    /* ==================== SUPPRESSION DES CADRES BLANCS INDIVIDUELS ==================== */
    .pos-container .pos-top-bar,
    .pos-container .pos-steps-nav,
    .pos-container .pos-tables-enligne-bar,
    .pos-container .pos-multi-carts-bar,
    .pos-container .pos-products-panel,
    .pos-container .pos-cart-panel {
        background: #FFFFFF !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
    }

    /* ==================== ESPACEMENTS PROPRES SANS BORDURES ==================== */
    .pos-container .pos-top-bar {
        padding: 10px 12px !important;
        margin-bottom: 4px !important;
        min-height: 72px !important;
        overflow: visible !important;
        align-items: center !important;
    }

    .pos-container .pos-multi-carts-bar {
        padding: 8px 12px !important;
        margin-bottom: 6px !important;
        border-top: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-bottom: 1px solid rgba(15, 23, 42, 0.06) !important;
    }

    .pos-container .pos-products-panel {
        padding: 12px !important;
        min-height: 350px !important;
        max-height: 80vh !important;
    }

    .pos-container .pos-cart-panel {
        padding: 12px !important;
        margin-top: 0 !important;
    }

    /* ==================== BARRE STEPS — SANS FOND (juste les pastilles) ==================== */
    .pos-container .pos-steps-nav {
        padding: 0 !important;
        gap: 8px !important;
        align-items: center !important;
    }

    .pos-container .pos-step {
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        font-weight: 800 !important;
        border-radius: 999px !important;
        transition: all 0.25s cubic-bezier(0.4,0,0.2,1) !important;
        letter-spacing: -0.01em !important;
    }

    .pos-container .pos-step.active {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 55%, #1D4ED8 100%) !important;
        color: #FFFFFF !important;
        box-shadow: 0 8px 18px rgba(37,99,235,0.45), inset 0 1px 0 rgba(255,255,255,0.40), inset 0 -1px 0 rgba(0,0,0,0.10) !important;
    }

    .pos-container .pos-step .step-number {
        background: rgba(255,255,255,0.28) !important;
        color: #FFFFFF !important;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.50) !important;
    }

    .pos-container .pos-step:not(.active) .step-number {
        background: linear-gradient(135deg, #DBEAFE, #BFDBFE) !important;
        color: #2563EB !important;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.90), 0 1px 3px rgba(37,99,235,0.20) !important;
    }

    /* ==================== PANIER — SANS FOND (juste les items) ==================== */
    .pos-container .pos-cart-items {
        background: transparent !important;
        padding: 4px 0 !important;
    }

    .pos-container #posToolsContainer {
        background: transparent !important;
        padding: 8px 0 !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        border-bottom: 1px solid rgba(15, 23, 42, 0.06) !important;
    }

    .pos-container #posSearchInput {
        font-family: 'Inter', sans-serif !important;
        font-weight: 600 !important;
        color: var(--p-ink) !important;
    }

    .pos-container #posSearchInput::placeholder {
        color: var(--p-ink-muted) !important;
        font-weight: 500 !important;
    }

    .pos-container #posMicBtn {
        background: #FFFFFF !important;
        color: #2563EB !important;
        border: 1px solid rgba(15, 23, 42, 0.08) !important;
        box-shadow: 0 2px 6px rgba(15,23,42,0.06) !important;
        transition: all 0.22s ease !important;
    }

    .pos-container #posMicBtn:hover {
        background: linear-gradient(135deg, #3B82F6, #2563EB) !important;
        color: #FFFFFF !important;
        transform: translateY(-2px) !important;
        box-shadow: 0 8px 20px rgba(37,99,235,0.45) !important;
    }

    .pos-container .pos-products-grid {
        gap: 8px !important;
        padding: 4px !important;
        background: transparent !important;
    }

    .pos-container .pos-category-card {
        background: linear-gradient(160deg, #FFFFFF 0%, #F8FBFF 100%) !important;
        border: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-radius: 18px !important;
        box-shadow: 0 2px 8px rgba(15,23,42,0.04), inset 0 1px 0 rgba(255,255,255,0.95) !important;
        transition: all 0.30s cubic-bezier(0.4,0,0.2,1) !important;
        padding: 12px 10px !important;
    }

    .pos-container .pos-category-card:hover {
        transform: translateY(-4px) !important;
        box-shadow: 0 16px 32px rgba(37,99,235,0.18), 0 4px 12px rgba(37,99,235,0.10), inset 0 1px 0 rgba(255,255,255,0.95) !important;
        border-color: rgba(37,99,235,0.25) !important;
    }

    .pos-container .pos-category-card.active {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 55%, #1D4ED8 100%) !important;
        color: #FFFFFF !important;
        box-shadow: 0 12px 28px rgba(37,99,235,0.45), inset 0 1px 0 rgba(255,255,255,0.30) !important;
        border-color: transparent !important;
    }

    .pos-container .pos-category-card.active span { color: #FFFFFF !important; opacity: 0.95 !important; }

    .pos-container .pos-product-card {
        position: relative !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: flex-start !important;
        background: #FFFFFF !important;
        border: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-radius: 16px !important;
        padding: 8px 6px !important;
        cursor: pointer !important;
        transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1) !important;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04) !important;
        overflow: hidden !important;
        min-height: 150px !important;
    }

    .pos-container .pos-product-card:hover {
        transform: translateY(-4px) !important;
        box-shadow: 0 12px 28px rgba(37, 99, 235, 0.18), 0 4px 12px rgba(37, 99, 235, 0.10) !important;
        border-color: rgba(37, 99, 235, 0.25) !important;
    }

    .pos-container .pos-product-card:active {
        transform: translateY(-1px) scale(0.98) !important;
    }

    .pos-container .pos-product-card.pos-out-of-stock {
        opacity: 0.55 !important;
        filter: grayscale(0.5) !important;
        cursor: not-allowed !important;
    }

    .pos-container .pos-product-img {
        border-radius: 12px !important;
        overflow: hidden !important;
        background: linear-gradient(135deg, #F1F5F9, #E2E8F0) !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        flex-shrink: 0 !important;
        box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.05) !important;
    }

    .pos-container .pos-product-name {
        font-family: 'Inter', sans-serif !important;
        font-weight: 700 !important;
        color: #0F172A !important;
        line-height: 1.3 !important;
        text-align: center !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        display: -webkit-box !important;
        -webkit-line-clamp: 2 !important;
        -webkit-box-orient: vertical !important;
        width: 100% !important;
    }

    .pos-container .pos-product-price {
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        gap: 1px !important;
        width: 100% !important;
        font-family: 'Manrope', 'Inter', sans-serif !important;
        font-weight: 800 !important;
        color: #2563EB !important;
        font-variant-numeric: tabular-nums !important;
        letter-spacing: -0.02em !important;
    }

    .pos-container .pos-cart-header { background: transparent !important; border: none !important; padding: 8px 0 !important; }

    .pos-container .pos-cart-header h3 {
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        font-weight: 800 !important;
        color: var(--p-ink) !important;
        gap: 8px !important;
    }

    .pos-container .pos-cart-header h3 i { color: #2563EB !important; }

    .pos-container .pos-cart-badge {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%) !important;
        color: #FFFFFF !important;
        box-shadow: 0 4px 12px rgba(37,99,235,0.45) !important;
    }

    .pos-container .pos-cart-item {
        background: transparent !important;
        border: none !important;
        border-bottom: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        transition: background 0.22s ease !important;
        padding: 10px 4px !important;
    }

    .pos-container .pos-cart-item:hover {
        background: rgba(239, 246, 255, 0.5) !important;
        transform: none !important;
    }

    .pos-container .pos-cart-item-name {
        font-family: 'Inter', sans-serif !important;
        font-weight: 800 !important;
        color: var(--p-ink) !important;
        letter-spacing: -0.01em !important;
    }

    .pos-container .pos-cart-item-total {
        font-family: 'Manrope', 'Inter', sans-serif !important;
        font-variant-numeric: tabular-nums !important;
        color: var(--p-blue) !important;
        font-weight: 900 !important;
    }

    .pos-container .pos-qty-btn {
        background: linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%) !important;
        color: #1D4ED8 !important;
        border: none !important;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.85), 0 2px 6px rgba(37,99,235,0.14) !important;
        transition: all 0.22s cubic-bezier(0.4,0,0.2,1) !important;
    }

    .pos-container .pos-qty-btn:hover {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%) !important;
        color: #FFFFFF !important;
        transform: scale(1.10) !important;
        box-shadow: 0 8px 20px rgba(37,99,235,0.50) !important;
    }

    .pos-container .pos-qty-btn:active { transform: scale(0.92) !important; }

    .pos-container .pos-qty-value { color: var(--p-ink) !important; font-family: 'Manrope', sans-serif !important; }

    .pos-container .pos-remove-btn {
        background: linear-gradient(135deg, #FEF2F2 0%, #FEE2E2 100%) !important;
        color: #EF4444 !important;
        border: none !important;
        border-radius: 10px !important;
        box-shadow: 0 2px 6px rgba(239,68,68,0.18), inset 0 1px 0 rgba(255,255,255,0.70) !important;
        transition: all 0.22s cubic-bezier(0.4,0,0.2,1) !important;
    }

    .pos-container .pos-remove-btn:hover {
        background: linear-gradient(135deg, #EF4444 0%, #DC2626 100%) !important;
        color: #FFFFFF !important;
        transform: scale(1.10) !important;
        box-shadow: 0 8px 20px rgba(239,68,68,0.50) !important;
    }

    .pos-container .pos-cart-total-row {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 55%, #7C3AED 100%) !important;
        color: #FFFFFF !important;
        border-radius: 18px !important;
        padding: 16px 22px !important;
        border: none !important;
        box-shadow: 0 14px 32px rgba(37,99,235,0.45), inset 0 1px 0 rgba(255,255,255,0.30) !important;
    }

    .pos-container .pos-cart-total-row span:first-child {
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        color: rgba(255,255,255,0.95) !important;
        font-weight: 800 !important;
        text-transform: uppercase !important;
        letter-spacing: 0.10em !important;
    }

    .pos-container .pos-cart-total-row span:last-child {
        font-family: 'Manrope', 'Inter', sans-serif !important;
        color: #FFFFFF !important;
        font-weight: 900 !important;
        letter-spacing: -0.03em !important;
        font-variant-numeric: tabular-nums !important;
        text-shadow: 0 2px 8px rgba(0,0,0,0.18) !important;
    }

    .pos-container .pos-validate-btn,
    .pos-container .pos-finalize-btn {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 30%, #06B6D4 65%, #7C3AED 100%) !important;
        color: #FFFFFF !important;
        border: none !important;
        border-radius: 18px !important;
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        font-weight: 800 !important;
        min-height: 56px !important;
        padding: 16px 22px !important;
        font-size: 18px !important;
        letter-spacing: 0.01em !important;
        box-shadow: 0 16px 38px rgba(37,99,235,0.50), 0 6px 14px rgba(6,182,212,0.30), 0 4px 12px rgba(124,58,237,0.25), inset 0 1px 0 rgba(255,255,255,0.40) !important;
        transition: all 0.28s cubic-bezier(0.4,0,0.2,1) !important;
        position: relative !important;
        overflow: hidden !important;
    }

    .pos-container .pos-validate-btn:hover:not(:disabled),
    .pos-container .pos-finalize-btn:hover:not(:disabled) {
        transform: translateY(-2px) !important;
        box-shadow: 0 22px 48px rgba(37,99,235,0.60), 0 8px 18px rgba(124,58,237,0.35), inset 0 1px 0 rgba(255,255,255,0.45) !important;
    }

    .pos-container .pos-validate-btn:disabled,
    .pos-container .pos-finalize-btn:disabled {
        background: #E5E7EB !important;
        color: #94A3B8 !important;
        box-shadow: none !important;
    }

    .pos-container .pos-payment-btn {
        background: #F8FAFC !important;
        color: #475569 !important;
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        font-weight: 800 !important;
        border: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-radius: 14px !important;
        box-shadow: none !important;
        transition: all 0.22s cubic-bezier(0.4,0,0.2,1) !important;
    }

    .pos-container .pos-payment-btn:hover:not(:disabled) {
        transform: translateY(-2px) !important;
        background: #FFFFFF !important;
        color: #0F172A !important;
        box-shadow: 0 8px 20px rgba(37,99,235,0.18) !important;
    }

    .pos-container .pos-payment-btn.active {
        background: linear-gradient(135deg, #3B82F6 0%, #2563EB 60%, #1D4ED8 100%) !important;
        color: #FFFFFF !important;
        border-color: transparent !important;
        box-shadow: 0 10px 24px rgba(37,99,235,0.45), inset 0 1px 0 rgba(255,255,255,0.30) !important;
    }

    .pos-container #posCreditBtn.active {
        background: linear-gradient(135deg, #F59E0B 0%, #D97706 60%, #B45309 100%) !important;
        box-shadow: 0 10px 24px rgba(245,158,11,0.48), inset 0 1px 0 rgba(255,255,255,0.30) !important;
    }

    .pos-container #posPartielBtn.active {
        background: linear-gradient(135deg, #8B5CF6 0%, #7C3AED 60%, #6D28D9 100%) !important;
        box-shadow: 0 10px 24px rgba(124,58,237,0.48), inset 0 1px 0 rgba(255,255,255,0.30) !important;
    }

    .pos-container .pos-payment-form input,
    .pos-container .pos-payment-form select {
        font-family: 'Inter', sans-serif !important;
        color: var(--p-ink) !important;
        background: #F8FAFC !important;
        border: 1px solid rgba(15, 23, 42, 0.06) !important;
        border-radius: 14px !important;
        box-shadow: none !important;
        transition: all 0.22s ease !important;
    }

    .pos-container .pos-payment-form input:focus,
    .pos-container .pos-payment-form select:focus {
        background: #FFFFFF !important;
        outline: none !important;
        border-color: rgba(37,99,235,0.40) !important;
        box-shadow: 0 0 0 3px rgba(37,99,235,0.15) !important;
    }

    .pos-container .pos-products-grid::-webkit-scrollbar,
    .pos-container .pos-cart-items::-webkit-scrollbar,
    .pos-container .pos-payment-form::-webkit-scrollbar { width: 8px; height: 8px; }

    .pos-container .pos-products-grid::-webkit-scrollbar-thumb,
    .pos-container .pos-cart-items::-webkit-scrollbar-thumb,
    .pos-container .pos-payment-form::-webkit-scrollbar-thumb {
        background: linear-gradient(135deg, #93C5FD 0%, #3B82F6 100%) !important;
        border-radius: 999px !important;
    }

    .pos-container button:focus-visible,
    .pos-container input:focus-visible {
        outline: 2px solid #3B82F6 !important;
        outline-offset: 2px !important;
    }

    /* ==================== RESPONSIVE MOBILE ==================== */
    @media (max-width: 700px) {
        .pos-container {
            padding: 8px !important;
        }
        .pos-container .pos-top-bar {
            padding: 8px !important;
            min-height: 68px !important;
        }
        .pos-container .pos-products-panel {
            padding: 8px !important;
        }
        .pos-container .pos-cart-panel {
            padding: 8px !important;
        }
    }
    `;
    document.head.appendChild(s);
    console.log('🎨 [POS] Design 2026 injecté — logique 100% intacte');
})();
