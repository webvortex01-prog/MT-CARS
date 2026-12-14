/**
 * MT CARS - MOTOR PRINCIPAL DA APLICAÇÃO (VITRINE PÚBLICA, SIMULADOR DEDO-DURO,
 * ISCA INTELIGENTE DE LEADS, ROBÔ WHATSAPP RETARGETING E CONTROLE DEMO)
 */

window.MTCarsApp = (function () {
  const { STORAGE_KEYS } = window.MTCarsData;
  const LIVE_CLIENT_VISITOR_ID = "vis_live_client_main";

  const state = {
    viewMode: "public", // 'public' | 'admin'
    adminTab: "radar", // 'radar' | 'stock' | 'bot' | 'crm' | 'sellers'
    cities: [],
    detectedCity: "",
    vehicles: [],
    visitors: [],
    leads: [],
    sellers: [],
    appointments: [],
    partnerStores: [],
    botLogs: [],
    botConfig: {},
    stats: {},
    liveFeed: [], // Feed de telemetria em tempo real entre abas
    currentSeller: null,
    currentStore: null,
    currentClient: null,
    sessionVisitorId: LIVE_CLIENT_VISITOR_ID,
    activeVehicleModalId: null,
    pendingVehicleAfterGate: null,
    gateTimerTriggered: false,
    cardSlideIndexes: {},
    heroPhotoIndex: 0,
    scrollyStep: 0,
    lojistaDashTab: "stores",
    lojistaSearch: "",
    wasAdminMasterSession: false,
    editingStoreMedia: {
      coverImage: "",
      logoImage: "",
      storePhotos: []
    },
    filters: {
      search: "",
      city: "",
      category: "",
      priceRange: "",
      minYear: "",
      transmission: "",
      sortBy: "featured"
    },
    adminFilters: {
      stockCity: "",
      stockGarage: "",
      stockStatus: "",
      stockSearch: "",
      crmSeller: "",
      crmCity: "",
      crmSearch: ""
    },
    simulator: {
      downPayment: 50000,
      installments: 48,
      hasTradeIn: false,
      tradeInModel: "",
      tradeInValue: ""
    }
  };

  function formatBRL(val) {
    const n = Number(val) || 0;
    return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  }

  function formatBRLWithCents(val) {
    const n = Number(val) || 0;
    return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function maskPhone(value) {
    const digits = String(value || "").replace(/\D/g, "").slice(0, 11);
    if (!digits.length) return "";
    if (digits.length <= 2) return `(${digits}`;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }

  function cleanPhoneDigits(phone) {
    const d = String(phone || "").replace(/\D/g, "");
    return d.startsWith("55") ? d : "55" + d;
  }

  function calculateInstallment(vehiclePrice, downPayment, months) {
    const financed = Math.max(0, Number(vehiclePrice) - Number(downPayment));
    if (financed <= 0) return 0;
    const n = Number(months) || 48;
    if (n <= 1) return financed;
    const rate = 0.0149;
    const factor = (rate * Math.pow(1 + rate, n)) / (Math.pow(1 + rate, n) - 1);
    return Math.round(financed * factor);
  }

  function loadStateFromStorage() {
    state.vehicles = window.MTCarsData.loadOrSeed(STORAGE_KEYS.VEHICLES, window.MTCarsData.INITIAL_VEHICLES);
    state.visitors = window.MTCarsData.loadOrSeed(STORAGE_KEYS.VISITORS, window.MTCarsData.INITIAL_VISITORS);
    state.leads = window.MTCarsData.loadOrSeed(STORAGE_KEYS.LEADS, window.MTCarsData.INITIAL_LEADS);
    state.sellers = window.MTCarsData.loadOrSeed(STORAGE_KEYS.SELLERS, window.MTCarsData.INITIAL_SELLERS);
    state.appointments = window.MTCarsData.loadOrSeed(STORAGE_KEYS.APPOINTMENTS, window.MTCarsData.INITIAL_APPOINTMENTS);
    state.partnerStores = window.MTCarsData.loadOrSeed(STORAGE_KEYS.PARTNER_STORES, window.MTCarsData.INITIAL_PARTNER_STORES);
    state.botLogs = window.MTCarsData.loadOrSeed(STORAGE_KEYS.BOT_LOGS, window.MTCarsData.INITIAL_BOT_LOGS);
    state.botConfig = window.MTCarsData.loadOrSeed(STORAGE_KEYS.BOT_CONFIG, window.MTCarsData.INITIAL_BOT_CONFIG);
    state.stats = window.MTCarsData.loadOrSeed(STORAGE_KEYS.STATS, window.MTCarsData.INITIAL_STATS);

    try {
      const savedFeed = localStorage.getItem("mtcars_live_feed_v1");
      if (savedFeed) state.liveFeed = JSON.parse(savedFeed);
    } catch (_) {}

    const savedClient = localStorage.getItem(STORAGE_KEYS.CURRENT_USER_LEAD);
    if (savedClient) {
      try {
        state.currentClient = JSON.parse(savedClient);
      } catch (_) {}
    } else {
      state.currentClient = null;
    }

    const savedSeller = localStorage.getItem(STORAGE_KEYS.CURRENT_SELLER);
    if (savedSeller) {
      try {
        state.currentSeller = JSON.parse(savedSeller);
      } catch (_) {}
    }
    if (!state.currentSeller) {
      state.currentSeller = state.sellers[0];
      localStorage.setItem(STORAGE_KEYS.CURRENT_SELLER, JSON.stringify(state.currentSeller));
    }

    const savedStore = localStorage.getItem(STORAGE_KEYS.CURRENT_STORE);
    if (savedStore) {
      try {
        state.currentStore = JSON.parse(savedStore);
      } catch (_) {
        state.currentStore = null;
      }
    } else {
      state.currentStore = null;
    }
  }

  function persistAll() {
    window.MTCarsData.save(STORAGE_KEYS.VEHICLES, state.vehicles);
    window.MTCarsData.save(STORAGE_KEYS.VISITORS, state.visitors);
    window.MTCarsData.save(STORAGE_KEYS.LEADS, state.leads);
    window.MTCarsData.save(STORAGE_KEYS.SELLERS, state.sellers);
    window.MTCarsData.save(STORAGE_KEYS.APPOINTMENTS, state.appointments);
    window.MTCarsData.save(STORAGE_KEYS.PARTNER_STORES, state.partnerStores);
    window.MTCarsData.save(STORAGE_KEYS.BOT_LOGS, state.botLogs);
    window.MTCarsData.save(STORAGE_KEYS.BOT_CONFIG, state.botConfig);
    window.MTCarsData.save(STORAGE_KEYS.STATS, state.stats);
    try {
      localStorage.setItem("mtcars_live_feed_v1", JSON.stringify(state.liveFeed.slice(0, 12)));
    } catch (_) {}
  }

  // Garante que o Visitante Real da Sua Aba de Vitrine esteja SEMPRE em 1º lugar no Radar ao Vivo
  function ensureLiveSessionVisitor() {
    state.sessionVisitorId = LIVE_CLIENT_VISITOR_ID;

    // Remove duplicatas antigas de vis_live_ se existirem
    state.visitors = state.visitors.filter(
      (v) => v.id === LIVE_CLIENT_VISITOR_ID || !String(v.id).startsWith("vis_live_")
    );

    let existingIdx = state.visitors.findIndex((v) => v.id === LIVE_CLIENT_VISITOR_ID);
    if (existingIdx === -1) {
      const liveVisitor = {
        id: LIVE_CLIENT_VISITOR_ID,
        isLiveSessionTab: true,
        name: state.currentClient ? state.currentClient.name : "🖥️ SUA ABA DE VITRINE (Cliente ao Vivo #409)",
        whatsapp: state.currentClient ? state.currentClient.whatsapp : "Aguardando Isca Inteligente",
        city: state.currentClient ? state.currentClient.city : (state.detectedCity || "Cuiabá"),
        isIdentified: Boolean(state.currentClient),
        online: true,
        lastSeenAt: Date.now(),
        lastUpdateStr: new Date().toLocaleTimeString("pt-BR"),
        enteredAt: Date.now(),
        currentVehicleId: "veh_101",
        currentAction: "🟢 Navegando ao vivo na Vitrine Estadual MT Cars",
        history: [
          { vehicleId: "veh_101", title: "Toyota Hilux SRX 2.8 (2023)", time: "agora" }
        ],
        simulation: {
          downPayment: 75000,
          installments: 48,
          installmentValue: calculateInstallment(259900, 75000, 48),
          hasTradeIn: false,
          tradeInModel: "",
          tradeInValue: 0
        },
        lockedBySellerId: null,
        lockedBySellerName: null,
        lockedAt: null,
        botTriggered: false
      };
      state.visitors.unshift(liveVisitor);
      persistAll();
    } else {
      const vis = state.visitors[existingIdx];
      vis.isLiveSessionTab = true;
      vis.online = true;
      if (state.currentClient) {
        vis.name = `${state.currentClient.name} (Sua Aba Ao Vivo)`;
        vis.whatsapp = state.currentClient.whatsapp;
        vis.city = state.currentClient.city;
        vis.isIdentified = true;
      }
      // Garante que fique no topo (1º card do Radar)
      if (existingIdx > 0) {
        state.visitors.splice(existingIdx, 1);
        state.visitors.unshift(vis);
      }
      persistAll();
    }
  }

  // Registra e transmite CADA ação da Aba Vitrine em tempo real para a Aba dos Vendedores!
  function trackVisitorAction(actionText, vehicleObj = null, simulationObj = null) {
    loadStateFromStorage();
    ensureLiveSessionVisitor();

    const visIdx = state.visitors.findIndex((v) => v.id === LIVE_CLIENT_VISITOR_ID);
    if (visIdx === -1) return;
    const vis = state.visitors[visIdx];

    const timeStr = new Date().toLocaleTimeString("pt-BR");
    vis.online = true;
    vis.lastSeenAt = Date.now();
    vis.lastUpdateStr = timeStr;
    vis.currentAction = actionText;

    if (vehicleObj) {
      vis.currentVehicleId = vehicleObj.id;
      if (!Array.isArray(vis.history)) vis.history = [];
      const lastHist = vis.history[vis.history.length - 1];
      if (!lastHist || lastHist.vehicleId !== vehicleObj.id) {
        vis.history.push({
          vehicleId: vehicleObj.id,
          title: `${vehicleObj.brand} ${vehicleObj.model.split(" ").slice(0, 2).join(" ")} (${vehicleObj.year})`,
          time: timeStr
        });
        if (vis.history.length > 6) vis.history.shift();
      }
    }

    if (simulationObj) {
      vis.simulation = { ...simulationObj };
      const crmLead = state.leads.find((l) => l.visitorId === vis.id);
      if (crmLead) {
        crmLead.downPayment = simulationObj.downPayment;
        crmLead.installments = simulationObj.installments;
        if (vehicleObj) {
          crmLead.vehicleId = vehicleObj.id;
          crmLead.vehicleTitle = vehicleObj.title;
          crmLead.vehiclePrice = vehicleObj.priceSale;
        }
        crmLead.tradeIn = simulationObj.hasTradeIn && simulationObj.tradeInModel
          ? `${simulationObj.tradeInModel} (${formatBRL(simulationObj.tradeInValue || 0)})`
          : "Sem veículo na troca";
      }
    } else if (vehicleObj && vis.simulation) {
      // Recalcula parcela estimada se trocou de veículo
      vis.simulation.installmentValue = calculateInstallment(
        vehicleObj.priceSale,
        vis.simulation.downPayment || Math.round(vehicleObj.priceSale * 0.3),
        vis.simulation.installments || 48
      );
    }

    // Coloca o visitante no topo #1 do Radar ao Vivo
    if (visIdx > 0) {
      state.visitors.splice(visIdx, 1);
      state.visitors.unshift(vis);
    }

    // Adiciona ao Feed de Telemetria ao Vivo
    state.liveFeed.unshift({
      id: "feed_" + Date.now(),
      time: timeStr,
      visitorName: vis.name,
      text: actionText
    });
    state.liveFeed = state.liveFeed.slice(0, 10);

    persistAll();

    // Emite via Quad-Sync (BroadcastChannel + LocalStorage + Node SSE + Firebase)
    window.MTCarsRealtime.emit("VISITOR_UPDATED", {
      visitorId: vis.id,
      actionText,
      timeStr,
      vehicleId: vehicleObj ? vehicleObj.id : vis.currentVehicleId
    });

    updateDemoBarBadges();
    if (state.viewMode === "admin" && window.MTCarsAdmin) {
      window.MTCarsAdmin.renderActiveTab(vis.id);
    }
  }

  async function initCitiesAndSelectors() {
    state.cities = await window.MTCarsData.fetchMTCities();
    populateCityDropdowns();
  }

  function populateCityDropdowns() {
    const selectors = [
      { id: "header-city-select", emptyLabel: "📍 Todo o Mato Grosso (142 Cidades)" },
      { id: "filter-city-select", emptyLabel: "Todas as Cidades do MT (IBGE)" },
      { id: "gate-city-select", emptyLabel: "Selecione sua cidade em MT..." },
      { id: "sell-car-city", emptyLabel: "Selecione a cidade do veículo..." },
      { id: "admin-stock-city-filter", emptyLabel: "Todas as Cidades MT" },
      { id: "admin-crm-city-filter", emptyLabel: "Todas as Cidades MT" },
      { id: "new-veh-city", emptyLabel: "Selecione a cidade em MT..." },
      { id: "edit-seller-city", emptyLabel: "Cidade Base em MT..." }
    ];

    selectors.forEach(({ id, emptyLabel }) => {
      const el = document.getElementById(id);
      if (!el) return;
      const currentVal = el.value;
      const optionsHtml = [
        `<option value="">${emptyLabel}</option>`,
        ...state.cities.map((c) => `<option value="${c}">${c} - MT</option>`)
      ].join("");
      el.innerHTML = optionsHtml;
      if (currentVal && state.cities.includes(currentVal)) {
        el.value = currentVal;
      }
    });
  }

  function detectUserLocation() {
    const hubCities = ["Cuiabá", "Sinop", "Rondonópolis", "Sorriso", "Primavera do Leste", "Campo Verde", "Lucas do Rio Verde", "Tangará da Serra", "Nova Mutum", "Várzea Grande"];
    const btn = document.getElementById("btn-detect-location");
    if (btn) {
      btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin text-amber-400"></i> <span>Localizando GPS em MT...</span>`;
      if (window.lucide) window.lucide.createIcons();
    }

    setTimeout(() => {
      const currentIdx = hubCities.indexOf(state.detectedCity);
      const pickedCity = state.currentClient?.city || hubCities[(currentIdx + 1) % hubCities.length];
      state.detectedCity = pickedCity;
      state.filters.sortBy = "regional_priority";

      const headerSelect = document.getElementById("header-city-select");
      if (headerSelect) headerSelect.value = pickedCity;

      if (btn) {
        btn.innerHTML = `<i data-lucide="locate-fixed" class="w-4 h-4 text-emerald-400"></i> <span>Priorizando: ${pickedCity} - MT</span>`;
      }

      showToast(`📍 Localização regional definida: ${pickedCity} - MT. Veículos da sua região aparecem primeiro!`, "emerald");
      trackVisitorAction(`📍 Ativou GPS regional em ${pickedCity} - MT`);
      renderPublicVitrine();
    }, 350);
  }

  function renderPublicVitrine() {
    const grid = document.getElementById("public-vehicles-grid");
    const countBadge = document.getElementById("public-results-count");
    const auditedHeaderCount = document.getElementById("header-audited-count");

    const availableVehicles = state.vehicles.filter((v) => v.status !== "Vendido" && v.photoStatus !== "pending_photos");
    if (auditedHeaderCount) {
      auditedHeaderCount.textContent = `${availableVehicles.length} Veículos & Motos em MT`;
    }

    if (!grid) return;

    let filtered = availableVehicles.filter((v) => {
      const q = state.filters.search.trim().toLowerCase();
      if (q) {
        const hay = `${v.brand} ${v.model} ${v.title} ${v.city} ${v.ref} ${v.category} ${v.garageName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (state.filters.city && v.city !== state.filters.city) return false;
      if (state.filters.category && v.category !== state.filters.category) return false;
      if (state.filters.transmission && v.transmission !== state.filters.transmission) return false;
      if (state.filters.minYear && Number(v.year) < Number(state.filters.minYear)) return false;

      if (state.filters.priceRange) {
        const p = Number(v.priceSale);
        if (state.filters.priceRange === "up_to_50" && p > 50000) return false;
        if (state.filters.priceRange === "50_to_100" && (p < 50000 || p > 100000)) return false;
        if (state.filters.priceRange === "100_to_180" && (p < 100000 || p > 180000)) return false;
        if (state.filters.priceRange === "above_180" && p <= 180000) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (state.detectedCity) {
        const aMatch = a.city === state.detectedCity ? 1 : 0;
        const bMatch = b.city === state.detectedCity ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
      }
      if (state.filters.sortBy === "price_asc") return a.priceSale - b.priceSale;
      if (state.filters.sortBy === "price_desc") return b.priceSale - a.priceSale;
      if (state.filters.sortBy === "fipe_discount") {
        return (b.priceFipe - b.priceSale) - (a.priceFipe - a.priceSale);
      }
      if (state.filters.sortBy === "year_desc") return b.year - a.year;
      return 0;
    });

    if (countBadge) {
      countBadge.innerHTML = `<span class="text-white font-bold">${filtered.length}</span> ${filtered.length === 1 ? "oferta encontrada" : "ofertas encontradas"}${state.detectedCity ? ` • Priorizando região de <span class="text-amber-400 font-semibold">${state.detectedCity}-MT</span>` : ""}`;
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full glass-panel rounded-2xl p-12 text-center border border-zinc-800">
          <div class="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-700 flex items-center justify-center mx-auto mb-4 text-amber-400">
            <i data-lucide="search-x" class="w-8 h-8"></i>
          </div>
          <h3 class="text-xl font-bold text-white mb-2">Nenhum veículo encontrado com estes filtros</h3>
          <p class="text-zinc-400 text-sm max-w-md mx-auto mb-6">Nossa central possui dezenas de garagens parceiras em todo o Mato Grosso. Limpe os filtros para ver todo o estoque estadual.</p>
          <button onclick="MTCarsApp.clearPublicFilters()" class="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white font-semibold text-sm transition">
            Limpar Filtros e Ver Todo o Estoque MT
          </button>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
      return;
    }

    grid.innerHTML = filtered.map((v, idx) => {
      const fipeDiff = Number(v.priceFipe) - Number(v.priceSale);
      const estDown = Math.round(v.priceSale * 0.3);
      const estInstallment = calculateInstallment(v.priceSale, estDown, 48);
      const isRegionalMatch = state.detectedCity && v.city === state.detectedCity;
      const isCompared = Array.isArray(state.compareList) && state.compareList.includes(v.id);
      const galleryImgs = Array.isArray(v.gallery) && v.gallery.length ? v.gallery : [v.image];
      const currentIdx = Math.min(state.cardSlideIndexes[v.id] || 0, galleryImgs.length - 1);
      const hasMulti = galleryImgs.length > 1;
      const dotsMax = Math.min(galleryImgs.length, 7);

      return `
        <article
          onmouseenter="MTCarsApp.onCardHover('${v.id}')"
          style="animation-delay: ${Math.min(idx * 45, 280)}ms"
          class="group glass-panel vehicle-card-clean animate-fade-up rounded-3xl overflow-hidden border ${
            isRegionalMatch
              ? "border-emerald-500/70"
              : "border-zinc-800/90 hover:border-blue-500"
          } flex flex-col justify-between"
        >
          <div>
            <!-- Foto com Mini-Carrossel Interativo Embutido (Passa todas as fotos direto aqui!) -->
            <div
              class="relative h-60 overflow-hidden vehicle-photo-frame select-none"
              ontouchstart="MTCarsApp.onCardTouchStart(event)"
              ontouchend="MTCarsApp.onCardTouchEnd(event, '${v.id}')"
            >
              <img
                id="card-img-${v.id}"
                src="${galleryImgs[currentIdx]}"
                alt="${v.title}"
                loading="lazy"
                onclick="MTCarsApp.openVehicleDetail('${v.id}')"
                class="card-slide-img w-full h-full object-cover group-hover:scale-105 cursor-pointer"
              />
              <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/35 pointer-events-none"></div>

              <!-- Topo Esquerdo: Cidade MT -->
              <div class="absolute top-3 left-3 flex items-center gap-1.5 z-10">
                <span class="px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md text-[11px] font-semibold text-white keep-white-text inline-flex items-center gap-1 border border-white/15">
                  <i data-lucide="map-pin" class="w-3 h-3 text-amber-400"></i>
                  <span>${v.city} - ${v.uf}</span>
                </span>
                ${isRegionalMatch ? `<span class="px-2 py-0.5 rounded-full bg-emerald-500 text-zinc-950 text-[10px] font-extrabold">Sua Região</span>` : ""}
              </div>

              <!-- Topo Direito: Tela Cheia + Contador Dinâmico + Comparar -->
              <div class="absolute top-3 right-3 flex items-center gap-1.5 z-10">
                <button
                  type="button"
                  onclick="event.stopPropagation(); MTCarsApp.openFullscreenLightbox('${v.id}', MTCarsApp.state.cardSlideIndexes['${v.id}'] || 0);"
                  title="Ampliar em Tela Cheia com Super Zoom"
                  class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-black/75 hover:bg-black text-white keep-white-text backdrop-blur-md transition inline-flex items-center gap-1 shadow border border-white/15"
                >
                  <i data-lucide="maximize-2" class="w-3 h-3 text-amber-400"></i>
                  <span id="card-counter-${v.id}">${currentIdx + 1}/${galleryImgs.length}</span>
                </button>
                <button
                  type="button"
                  onclick="event.stopPropagation(); MTCarsApp.toggleCompareVehicle('${v.id}');"
                  title="Adicionar ao Comparador"
                  class="w-7 h-7 rounded-full text-[11px] font-bold backdrop-blur-md transition flex items-center justify-center border border-white/15 ${
                    isCompared
                      ? "bg-amber-500 text-zinc-950 shadow"
                      : "bg-black/75 text-zinc-200 hover:bg-black keep-white-text"
                  }"
                >
                  ${isCompared ? `<i data-lucide="check" class="w-3.5 h-3.5"></i>` : `<i data-lucide="scale" class="w-3.5 h-3.5"></i>`}
                </button>
              </div>

              <!-- Setas Laterais do Carrossel Direto no Card -->
              ${
                hasMulti
                  ? `
                    <button
                      type="button"
                      onclick="event.stopPropagation(); MTCarsApp.stepCardPhoto('${v.id}', -1);"
                      aria-label="Foto anterior"
                      class="card-carousel-arrow absolute left-2.5 top-1/2 -translate-y-1/2 z-10 opacity-90 sm:opacity-75 group-hover:opacity-100"
                    >
                      <i data-lucide="chevron-left" class="w-4 h-4"></i>
                    </button>
                    <button
                      type="button"
                      onclick="event.stopPropagation(); MTCarsApp.stepCardPhoto('${v.id}', 1);"
                      aria-label="Próxima foto"
                      class="card-carousel-arrow absolute right-2.5 top-1/2 -translate-y-1/2 z-10 opacity-90 sm:opacity-75 group-hover:opacity-100"
                    >
                      <i data-lucide="chevron-right" class="w-4 h-4"></i>
                    </button>
                  `
                  : ""
              }

              <!-- Base da Foto: Bolinhas Indicadoras + Selo FIPE & Ref -->
              <div class="absolute bottom-2.5 left-3 right-3 z-10 space-y-2">
                ${
                  hasMulti
                    ? `
                      <div id="card-dots-${v.id}" class="flex items-center justify-center gap-1.5">
                        ${Array.from({ length: dotsMax })
                          .map((_, di) => {
                            const activeDot = currentIdx % dotsMax === di;
                            return `<button type="button" onclick="event.stopPropagation(); MTCarsApp.setCardPhoto('${v.id}', ${di});" class="card-carousel-dot ${activeDot ? "is-active" : ""}" aria-label="Ir para foto ${di + 1}"></button>`;
                          })
                          .join("")}
                      </div>
                    `
                    : ""
                }
                <div class="flex items-center justify-between gap-2">
                  ${
                    fipeDiff > 0
                      ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-500 text-zinc-950 text-[11px] font-extrabold shadow">
                          -${formatBRL(fipeDiff)} abaixo da FIPE
                         </span>`
                      : `<span class="px-2.5 py-1 rounded-lg bg-zinc-900/90 text-zinc-200 text-[11px] font-semibold keep-white-text">${v.highlightTag || "Vistoriado"}</span>`
                  }
                  <span class="text-[11px] font-mono text-zinc-200 bg-black/70 px-2 py-0.5 rounded-md keep-white-text border border-white/10">${v.ref}</span>
                </div>
              </div>
            </div>

            <!-- Corpo Editorial do Card -->
            <div class="p-5 space-y-3.5">
              <div>
                <div class="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                  <span class="font-extrabold text-blue-400 uppercase tracking-wider">${v.category}</span>
                  <span class="text-emerald-400 font-bold inline-flex items-center gap-1">
                    <i data-lucide="shield-check" class="w-3.5 h-3.5"></i>
                    <span>Loja Verificada</span>
                  </span>
                </div>

                <h3
                  onclick="MTCarsApp.openVehicleDetail('${v.id}')"
                  class="font-editorial text-lg font-extrabold text-white group-hover:text-blue-400 transition line-clamp-1 cursor-pointer"
                >
                  ${v.title}
                </h3>
              </div>

              <!-- Cartão Discreto da Loja Parceira -->
              <button
                type="button"
                onclick="event.stopPropagation(); MTCarsApp.filterByStoreName('${String(v.garageName || "Loja Parceira MT").replace(/'/g, "\\'")}');"
                class="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800/90 hover:border-blue-500/60 text-xs transition text-left"
                title="Ver todos os veículos desta loja"
              >
                <span class="font-bold text-zinc-200 truncate inline-flex items-center gap-1.5">
                  <i data-lucide="store" class="w-3.5 h-3.5 text-blue-400 shrink-0"></i>
                  <span class="truncate">${v.garageName || "Loja Parceira MT"}</span>
                </span>
                <span class="text-amber-400 font-extrabold shrink-0 text-[11px]">★ ${window.MTCarsData.getStoreProfile(v).rating}</span>
              </button>

              <!-- Linha de Especificações -->
              <div class="grid grid-cols-3 gap-2 text-[11px] text-zinc-400 pb-3.5 border-b border-zinc-800/80">
                <div class="px-2 py-1.5 rounded-lg bg-zinc-950/70 border border-zinc-800/60 text-center">
                  <span class="block text-[9px] uppercase text-zinc-500">Ano</span>
                  <strong class="text-zinc-200 font-bold">${v.year}</strong>
                </div>
                <div class="px-2 py-1.5 rounded-lg bg-zinc-950/70 border border-zinc-800/60 text-center">
                  <span class="block text-[9px] uppercase text-zinc-500">KM</span>
                  <strong class="text-zinc-200 font-bold">${Number(v.km).toLocaleString("pt-BR")}</strong>
                </div>
                <div class="px-2 py-1.5 rounded-lg bg-zinc-950/70 border border-zinc-800/60 text-center">
                  <span class="block text-[9px] uppercase text-zinc-500">Câmbio</span>
                  <strong class="text-zinc-200 font-bold truncate block">${v.transmission}</strong>
                </div>
              </div>

              <!-- Preço Forte + Estimativa de Parcela na Loja -->
              <div class="flex items-baseline justify-between gap-2">
                <div>
                  <span class="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Valor na Loja</span>
                  <span class="font-editorial text-2xl font-black text-white tracking-tight">${formatBRL(v.priceSale)}</span>
                </div>
                <div class="text-right">
                  <span class="text-[11px] text-zinc-400 block">FIPE: <del>${formatBRL(v.priceFipe)}</del></span>
                  <span class="text-xs font-extrabold text-emerald-400">Est. 48x ${formatBRL(estInstallment)}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Ações do Card: Ver Ficha & Loja + Agendar Visita VIP -->
          <div class="px-5 pb-5 flex items-center gap-2">
            <button
              onclick="MTCarsApp.openVehicleDetail('${v.id}')"
              class="flex-1 py-2.5 px-3 rounded-xl bg-blue-700 hover:bg-blue-600 text-white keep-white-text font-bold text-xs flex items-center justify-center gap-1.5 transition shadow"
            >
              <span>Ver Ficha e Loja</span>
              <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
            </button>
            <button
              type="button"
              onclick="event.stopPropagation(); MTCarsApp.openScheduleVisitModal('${v.id}');"
              title="Agendar Visita VIP na Loja"
              class="btn-premium-gold py-2.5 px-3.5 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition shrink-0 shadow"
            >
              <i data-lucide="calendar-check" class="w-3.5 h-3.5"></i>
              <span>Agendar VIP</span>
            </button>
          </div>
        </article>
      `;
    }).join("");

    renderHeroShowcase();
    renderPublicPartnerStores();
    if (window.lucide) window.lucide.createIcons();
  }

  // =========================================================================
  // CARROSSEL INTERATIVO DIRETO NOS CARDS + SWIPE MOBILE + PALCO 3D DO HERO
  // =========================================================================
  function setCardPhoto(vehicleId, newIndex) {
    const v = state.vehicles.find((item) => item.id === vehicleId);
    if (!v) return;
    const imgs = Array.isArray(v.gallery) && v.gallery.length ? v.gallery : [v.image];
    const safeIdx = ((newIndex % imgs.length) + imgs.length) % imgs.length;
    state.cardSlideIndexes[vehicleId] = safeIdx;

    const imgEl = document.getElementById(`card-img-${vehicleId}`);
    if (imgEl) {
      imgEl.style.opacity = "0.25";
      setTimeout(() => {
        imgEl.src = imgs[safeIdx];
        imgEl.style.opacity = "1";
      }, 95);
    }

    const counterEl = document.getElementById(`card-counter-${vehicleId}`);
    if (counterEl) {
      counterEl.textContent = `${safeIdx + 1}/${imgs.length}`;
    }

    const dotsWrap = document.getElementById(`card-dots-${vehicleId}`);
    if (dotsWrap) {
      const dots = dotsWrap.querySelectorAll(".card-carousel-dot");
      const activePos = safeIdx % Math.max(1, dots.length);
      dots.forEach((d, idx) => d.classList.toggle("is-active", idx === activePos));
    }
  }

  function stepCardPhoto(vehicleId, delta) {
    const current = state.cardSlideIndexes[vehicleId] || 0;
    setCardPhoto(vehicleId, current + delta);
  }

  let cardTouchStartX = 0;
  function onCardTouchStart(e) {
    if (e.touches && e.touches.length) {
      cardTouchStartX = e.touches[0].clientX;
    }
  }

  function onCardTouchEnd(e, vehicleId) {
    if (!e.changedTouches || !e.changedTouches.length) return;
    const diff = e.changedTouches[0].clientX - cardTouchStartX;
    if (Math.abs(diff) > 36) {
      stepCardPhoto(vehicleId, diff < 0 ? 1 : -1);
    }
  }

  function renderHeroShowcase() {
    const box = document.getElementById("hero-featured-showcase");
    if (!box) return;
    const available = (state.vehicles || []).filter((v) => v.status !== "Vendido" && v.photoStatus !== "pending_photos");
    const feat = available[0];
    if (!feat) return;

    const imgs = Array.isArray(feat.gallery) && feat.gallery.length ? feat.gallery : [feat.image];
    const idx = ((state.heroPhotoIndex || 0) % imgs.length + imgs.length) % imgs.length;
    const fipeDiff = Math.max(0, Number(feat.priceFipe) - Number(feat.priceSale));

    box.innerHTML = `
      <div class="flex items-center justify-between gap-2 px-1">
        <span class="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-300">
          <span class="w-2 h-2 rounded-full bg-amber-400"></span>
          Destaque Real da Semana
        </span>
        <span class="px-2.5 py-0.5 rounded-full bg-emerald-500 text-zinc-950 text-[10px] font-black">
          ${feat.city} - ${feat.uf}
        </span>
      </div>

      <div class="relative rounded-2xl overflow-hidden h-56 sm:h-64 border border-white/15 bg-zinc-950 select-none">
        <img
          id="hero-showcase-img"
          src="${imgs[idx]}"
          alt="${feat.title}"
          onclick="MTCarsApp.openFullscreenLightbox('${feat.id}', MTCarsApp.state.heroPhotoIndex || 0)"
          class="card-slide-img w-full h-full object-cover cursor-zoom-in"
        />
        <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 pointer-events-none"></div>

        ${
          imgs.length > 1
            ? `
              <button type="button" onclick="MTCarsApp.stepHeroPhoto(-1)" aria-label="Foto anterior do destaque"
                class="card-carousel-arrow absolute left-2.5 top-1/2 -translate-y-1/2 z-10">
                <i data-lucide="chevron-left" class="w-4 h-4"></i>
              </button>
              <button type="button" onclick="MTCarsApp.stepHeroPhoto(1)" aria-label="Próxima foto do destaque"
                class="card-carousel-arrow absolute right-2.5 top-1/2 -translate-y-1/2 z-10">
                <i data-lucide="chevron-right" class="w-4 h-4"></i>
              </button>
            `
            : ""
        }

        <div class="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
          ${fipeDiff > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-500 text-zinc-950 text-[11px] font-black shadow">-${formatBRL(fipeDiff)} da FIPE</span>` : "<span></span>"}
          <span id="hero-showcase-counter" class="px-2.5 py-1 rounded-full bg-black/75 border border-white/20 text-[11px] font-bold text-white keep-white-text">
            Foto ${idx + 1} de ${imgs.length}
          </span>
        </div>
      </div>

      <div class="space-y-3 px-1">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 class="font-editorial text-lg font-extrabold text-white truncate">${feat.title}</h3>
            <p class="text-xs text-blue-100 truncate">
              🏪 ${feat.garageName} • ${feat.year} • ${Number(feat.km).toLocaleString("pt-BR")} km
            </p>
          </div>
          <div class="text-right shrink-0">
            <span class="text-[10px] text-amber-300 font-bold uppercase block">Na Loja</span>
            <strong class="font-editorial text-xl font-black text-white">${formatBRL(feat.priceSale)}</strong>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <button type="button" onclick="MTCarsApp.openVehicleDetail('${feat.id}')"
            class="py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white keep-white-text font-bold text-xs transition">
            Ver Ficha Completa
          </button>
          <button type="button" onclick="MTCarsApp.openScheduleVisitModal('${feat.id}')"
            class="btn-premium-gold py-2.5 px-3 rounded-xl font-black text-xs shadow-lg transition">
            Agendar Visita VIP
          </button>
        </div>
      </div>
    `;
  }

  function stepHeroPhoto(delta) {
    const available = (state.vehicles || []).filter((v) => v.status !== "Vendido" && v.photoStatus !== "pending_photos");
    const feat = available[0];
    if (!feat) return;
    const imgs = Array.isArray(feat.gallery) && feat.gallery.length ? feat.gallery : [feat.image];
    state.heroPhotoIndex = (((state.heroPhotoIndex || 0) + delta) % imgs.length + imgs.length) % imgs.length;

    const imgEl = document.getElementById("hero-showcase-img");
    const counterEl = document.getElementById("hero-showcase-counter");
    if (imgEl) {
      imgEl.style.opacity = "0.25";
      setTimeout(() => {
        imgEl.src = imgs[state.heroPhotoIndex];
        imgEl.style.opacity = "1";
      }, 95);
    }
    if (counterEl) {
      counterEl.textContent = `Foto ${state.heroPhotoIndex + 1} de ${imgs.length}`;
    }
  }

  // =========================================================================
  // MOTOR DE SCROLLYTELLING + SCROLL REVEAL + CONTADORES ANIMADOS
  // =========================================================================
  const SCROLLY_LABELS = [
    "Cena 01 / 04 • Vitrine Estadual Verificada",
    "Cena 02 / 04 • Protocolo VIP de Visita na Loja",
    "Cena 03 / 04 • Negociação Direta com o Lojista",
    "Cena 04 / 04 • Portal Exclusivo dos Lojistas MT"
  ];

  function setScrollyStep(stepIdx) {
    const safe = Math.max(0, Math.min(3, Number(stepIdx) || 0));
    state.scrollyStep = safe;

    document.querySelectorAll("[data-scrolly-step]").forEach((el) => {
      const idx = Number(el.getAttribute("data-scrolly-step"));
      el.classList.toggle("is-active", idx === safe);
    });

    document.querySelectorAll("[data-scrolly-scene]").forEach((el) => {
      const idx = Number(el.getAttribute("data-scrolly-scene"));
      el.classList.toggle("is-active", idx === safe);
    });

    document.querySelectorAll("[data-scrolly-dot]").forEach((dot) => {
      const idx = Number(dot.getAttribute("data-scrolly-dot"));
      if (idx === safe) {
        dot.className = "scrolly-dot w-7 h-1.5 rounded-full bg-amber-400 transition-all";
      } else {
        dot.className = "scrolly-dot w-2 h-1.5 rounded-full bg-white/30 transition-all";
      }
    });

    const lbl = document.getElementById("scrolly-stage-label");
    if (lbl) lbl.textContent = SCROLLY_LABELS[safe] || SCROLLY_LABELS[0];
  }

  let scrollEngineInitialized = false;
  function initScrollAnimations() {
    if (scrollEngineInitialized) return;
    scrollEngineInitialized = true;

    // 1. Barra de Progresso Cinematográfica no Topo
    const progressBar = document.getElementById("scroll-progress-bar");
    let ticking = false;
    window.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        if (progressBar) {
          const scrollTop = window.scrollY || document.documentElement.scrollTop;
          const docHeight = document.documentElement.scrollHeight - window.innerHeight;
          const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
          progressBar.style.width = `${pct}%`;
        }
        ticking = false;
      });
    }, { passive: true });

    // 2. Scroll Reveal Suave nas Seções
    if ("IntersectionObserver" in window) {
      const revealObs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12 }
      );
      document.querySelectorAll(".reveal-on-scroll").forEach((el) => revealObs.observe(el));

      // 3. Scrollytelling Automático conforme você desce pelos 4 Capítulos
      const scrollyObs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const stepIdx = Number(entry.target.getAttribute("data-scrolly-step"));
              if (!Number.isNaN(stepIdx)) {
                setScrollyStep(stepIdx);
              }
            }
          });
        },
        { rootMargin: "-30% 0px -45% 0px", threshold: 0.15 }
      );
      document.querySelectorAll("[data-scrolly-step]").forEach((el) => scrollyObs.observe(el));

      // 4. Contadores Numéricos Animados (0 -> 142, 0 -> 100%)
      const countObs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const el = entry.target;
            const target = Number(el.getAttribute("data-target")) || 0;
            const duration = 900;
            const startTime = performance.now();
            function tick(now) {
              const progress = Math.min(1, (now - startTime) / duration);
              const eased = 1 - Math.pow(1 - progress, 3);
              el.textContent = String(Math.round(target * eased));
              if (progress < 1) requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
            countObs.unobserve(el);
          });
        },
        { threshold: 0.4 }
      );
      document.querySelectorAll(".count-up-num").forEach((el) => countObs.observe(el));
    } else {
      document.querySelectorAll(".reveal-on-scroll").forEach((el) => el.classList.add("is-visible"));
    }
  }

  function renderPublicPartnerStores() {
    const grid = document.getElementById("public-partner-stores-grid");
    if (!grid) return;

    const storesMap = {};
    const availableVehicles = (state.vehicles || []).filter((v) => v.status !== "Vendido" && v.photoStatus !== "pending_photos");

    (state.partnerStores || []).forEach((st) => {
      const key = (st.name || "").trim().toLowerCase();
      if (!key) return;
      storesMap[key] = {
        id: st.id || "",
        name: st.name,
        city: st.city || "Cuiabá",
        region: st.region || `${st.city || "Cuiabá"} - MT`,
        years: st.years || "Parceira Verificada MT Car",
        rating: st.rating || "4.9",
        bio: st.bio || `Loja parceira verificada MT Car em ${st.city || "MT"}. Financiamento, alienação e fechamento direto na loja.`,
        coverImage: st.coverImage || "",
        logoImage: st.logoImage || "",
        storePhotos: Array.isArray(st.storePhotos) ? st.storePhotos : [],
        activeCount: 0
      };
    });

    availableVehicles.forEach((v) => {
      const storeName = v.garageName || "Loja Parceira MT";
      const key = storeName.trim().toLowerCase();
      const profile = window.MTCarsData.getStoreProfile(v);
      if (!storesMap[key]) {
        storesMap[key] = {
          id: profile.id || "",
          name: profile.name,
          city: v.city || "Cuiabá",
          region: profile.region,
          years: profile.years,
          rating: profile.rating,
          bio: profile.bio,
          coverImage: profile.coverImage || "",
          logoImage: profile.logoImage || "",
          storePhotos: Array.isArray(profile.storePhotos) ? profile.storePhotos : [],
          activeCount: 0
        };
      }
      storesMap[key].activeCount += 1;
    });

    const list = Object.values(storesMap).sort((a, b) => b.activeCount - a.activeCount);
    grid.innerHTML = list.map((st) => {
      const initials = st.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "MT";
      const escapedName = st.name.replace(/'/g, "\\'");
      const totalStoreImgs = (st.coverImage ? 1 : 0) + (st.storePhotos ? st.storePhotos.length : 0);
      return `
        <div class="glass-panel store-trust-card rounded-2xl overflow-hidden border border-zinc-800 flex flex-col justify-between">
          <div>
            <!-- Capa / Fachada da Loja Parceira -->
            <div class="relative h-32 w-full overflow-hidden section-dark-band ${
              st.coverImage
                ? "bg-slate-950"
                : "bg-gradient-to-br from-[#041536] via-[#0038A8] to-[#047857]"
            }">
              ${
                st.coverImage
                  ? `<img src="${st.coverImage}" alt="Fachada ${st.name}" class="w-full h-full object-cover cursor-pointer transition-transform duration-500 hover:scale-105" onclick="MTCarsApp.openStorePhotoLightbox('${escapedName}', 0)" />
                     <div class="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent pointer-events-none"></div>`
                  : `<div class="absolute inset-0 opacity-20 pointer-events-none" style="background-image: radial-gradient(circle at 20% 25%, #f59e0b 0, transparent 45%), radial-gradient(circle at 85% 75%, #10b981 0, transparent 45%);"></div>
                     <div class="absolute inset-0 flex items-center justify-end pr-5 opacity-15 pointer-events-none">
                       <i data-lucide="building-2" class="w-20 h-20 text-white"></i>
                     </div>`
              }
              <div class="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2">
                <span class="px-2.5 py-1 rounded-full bg-emerald-500/90 text-zinc-950 text-[10px] font-black inline-flex items-center gap-1 shadow">
                  <i data-lucide="shield-check" class="w-3 h-3"></i> Verificada MT
                </span>
                <div class="flex items-center gap-1.5">
                  ${
                    totalStoreImgs > 0
                      ? `<button type="button" onclick="MTCarsApp.openStorePhotoLightbox('${escapedName}', 0)" class="px-2 py-0.5 rounded-full bg-black/70 hover:bg-black text-white keep-white-text text-[10px] font-bold border border-white/20 transition">
                           📸 ${totalStoreImgs} ${totalStoreImgs === 1 ? "foto" : "fotos"}
                         </button>`
                      : ""
                  }
                  <span class="px-2 py-0.5 rounded-full bg-black/70 text-amber-300 text-[10px] font-black border border-amber-400/30">★ ${st.rating}</span>
                </div>
              </div>
            </div>

            <div class="p-5 pt-0 space-y-3">
              <div class="flex items-end gap-3 -mt-6 relative z-10">
                ${
                  st.logoImage
                    ? `<img src="${st.logoImage}" alt="Logo ${st.name}" class="w-14 h-14 rounded-2xl object-cover border-2 border-white/80 bg-white shadow-lg shrink-0" />`
                    : `<div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-700 to-emerald-600 border-2 border-white/80 flex items-center justify-center text-white keep-white-text font-black text-base shrink-0 shadow-lg">
                         ${initials}
                       </div>`
                }
                <div class="min-w-0 pb-0.5">
                  <h3 class="font-editorial text-base font-extrabold text-white truncate">${st.name}</h3>
                  <span class="text-[11px] text-zinc-400 inline-flex items-center gap-1 truncate">
                    <i data-lucide="map-pin" class="w-3 h-3 text-blue-400 shrink-0"></i> ${st.region}
                  </span>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-400 font-bold">
                  <i data-lucide="award" class="w-3 h-3"></i> ${st.years}
                </span>
              </div>

              <p class="text-xs text-zinc-300 leading-relaxed line-clamp-3">
                ${st.bio}
              </p>
            </div>
          </div>

          <div class="px-5 py-3.5 border-t border-zinc-800/80 flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-emerald-400">
              ${st.activeCount} ${st.activeCount === 1 ? "oferta ativa" : "ofertas ativas"}
            </span>
            <button
              type="button"
              onclick="MTCarsApp.filterByStoreName('${escapedName}')"
              class="px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-600 text-white keep-white-text font-bold text-xs transition inline-flex items-center gap-1.5 shadow"
            >
              <span>Ver Estoque desta Loja</span>
              <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `;
    }).join("");
    if (window.lucide) window.lucide.createIcons();
  }

  function filterByStoreName(storeName) {
    state.filters.category = "";
    state.filters.city = "";
    state.filters.priceRange = "";
    state.filters.minYear = "";
    state.filters.transmission = "";
    const searchInput = document.getElementById("filter-search-input");
    if (searchInput) searchInput.value = storeName;
    ["filter-city-select", "filter-category-select", "filter-price-select", "filter-year-select", "filter-transmission-select", "header-city-select"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    applyPublicFilters();
    const estoqueSection = document.getElementById("estoque-section");
    if (estoqueSection) {
      estoqueSection.scrollIntoView({ behavior: "smooth" });
    }
    showToast(`🏪 Exibindo ofertas verificadas da loja: ${storeName}`, "emerald");
  }

  let lastHoveredVehicleId = null;
  function onCardHover(vehicleId) {
    if (lastHoveredVehicleId === vehicleId) return;
    lastHoveredVehicleId = vehicleId;
    const v = state.vehicles.find((item) => item.id === vehicleId);
    if (!v) return;
    trackVisitorAction(`🖱️ Passou o mouse no card: ${v.title} (${v.city}-MT) — ${formatBRL(v.priceSale)}`, v);
  }

  function openVehicleDetail(vehicleId) {
    const v = state.vehicles.find((item) => item.id === vehicleId);
    if (!v) return;

    if (!state.currentClient) {
      state.pendingVehicleAfterGate = vehicleId;
      trackVisitorAction(`🔒 Clicou para abrir ${v.title} (Preenchendo Isca Inteligente de WhatsApp)`, v);
      openLeadGateModal(`Desbloqueie as fotos, laudo e o Simulador Oficial do ${v.title}`);
      return;
    }

    showVehicleDetailModal(v);
  }

  function showVehicleDetailModal(v) {
    state.activeVehicleModalId = v.id;
    const defaultDown = Math.round((v.priceSale * 0.3) / 1000) * 1000;
    state.simulator = {
      downPayment: defaultDown,
      installments: 48,
      hasTradeIn: false,
      tradeInModel: "",
      tradeInValue: "",
      hasConsortium: false,
      consortiumAdmin: "",
      consortiumValue: ""
    };

    const modal = document.getElementById("vehicle-detail-modal");
    if (!modal) return;

    const fipeDiff = Number(v.priceFipe) - Number(v.priceSale);
    const installmentVal = calculateInstallment(v.priceSale, state.simulator.downPayment, state.simulator.installments);

    trackVisitorAction(
      `🚘 Abriu Ficha & Simulador: ${v.title} (${v.year}) - ${formatBRL(v.priceSale)}`,
      v,
      {
        downPayment: state.simulator.downPayment,
        installments: state.simulator.installments,
        installmentValue: installmentVal,
        hasTradeIn: false,
        tradeInModel: "",
        tradeInValue: 0
      }
    );

    const content = document.getElementById("vehicle-detail-content");
    const galleryImgs = Array.isArray(v.gallery) && v.gallery.length ? v.gallery : [v.image];
    const storeProfile = window.MTCarsData.getStoreProfile(v);
    state.currentDetailPhotoIdx = 0;

    content.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div class="lg:col-span-7 space-y-5">
          <div class="relative rounded-2xl overflow-hidden vehicle-photo-frame border border-zinc-800 h-72 sm:h-96 group">
            <img
              id="detail-main-photo"
              src="${galleryImgs[0]}"
              alt="${v.title}"
              onclick="MTCarsApp.openFullscreenLightbox('${v.id}', MTCarsApp.state.currentDetailPhotoIdx || 0)"
              class="w-full h-full object-cover cursor-zoom-in transition-transform duration-300"
            />
            <div class="absolute top-3 left-3 flex flex-wrap gap-2 pointer-events-none">
              <span class="px-3 py-1.5 rounded-xl bg-black/80 border border-zinc-700 text-xs font-bold text-white keep-white-text">
                📍 ${v.city} - ${v.uf}
              </span>
              <span class="px-3 py-1.5 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-extrabold">
                ✔ Verificado MT Car • Ref: ${v.ref}
              </span>
            </div>

            <!-- Botão Ver em Tela Cheia com Zoom -->
            <button
              type="button"
              onclick="MTCarsApp.openFullscreenLightbox('${v.id}', MTCarsApp.state.currentDetailPhotoIdx || 0)"
              class="absolute top-3 right-3 px-3.5 py-2 rounded-xl bg-black/80 hover:bg-black text-white keep-white-text text-xs font-extrabold flex items-center gap-1.5 shadow-xl border border-white/20 transition"
            >
              <i data-lucide="maximize-2" class="w-4 h-4"></i>
              <span>🔍 Ver em Tela Cheia (${galleryImgs.length} fotos)</span>
            </button>

            ${
              fipeDiff > 0
                ? `<div class="absolute bottom-3 left-3 pointer-events-none">
                     <span class="px-3 py-1.5 rounded-xl bg-amber-500 text-zinc-950 text-xs font-extrabold shadow-lg">
                       🔥 Oportunidade: ${formatBRL(fipeDiff)} Abaixo da Tabela FIPE
                     </span>
                   </div>`
                : ""
            }
          </div>

          ${
            galleryImgs.length > 1
              ? `<div class="flex gap-2.5 overflow-x-auto pb-1">
                  ${galleryImgs
                    .map(
                      (imgUrl, idx) => `
                    <div class="relative shrink-0">
                      <button
                        type="button"
                        onclick="document.getElementById('detail-main-photo').src='${imgUrl}'; MTCarsApp.state.currentDetailPhotoIdx=${idx};"
                        ondblclick="MTCarsApp.openFullscreenLightbox('${v.id}', ${idx})"
                        class="w-24 h-16 rounded-xl overflow-hidden border-2 border-zinc-700 hover:border-blue-500 transition block"
                      >
                        <img src="${imgUrl}" class="w-full h-full object-cover" alt="Ângulo ${idx + 1}" />
                      </button>
                    </div>
                  `
                    )
                    .join("")}
                </div>`
              : ""
          }

          <div class="glass-panel rounded-2xl p-5 border border-zinc-800">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <span class="text-xs font-bold uppercase tracking-wider text-blue-400">${v.category} • INTERMEDIAÇÃO GARANTIDA MT CARS</span>
                <h2 class="text-2xl font-extrabold text-white">${v.title}</h2>
              </div>
              <div class="text-right">
                <span class="text-xs text-zinc-400 block">Valor à Vista</span>
                <span class="text-2xl font-black text-emerald-400">${formatBRL(v.priceSale)}</span>
              </div>
            </div>

            <p class="text-sm text-zinc-300 leading-relaxed mb-5">${v.description}</p>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              <div class="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80">
                <span class="text-[11px] text-zinc-500 block">Ano / Modelo</span>
                <span class="text-sm font-bold text-white">${v.year}</span>
              </div>
              <div class="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80">
                <span class="text-[11px] text-zinc-500 block">Quilometragem</span>
                <span class="text-sm font-bold text-white">${Number(v.km).toLocaleString("pt-BR")} km</span>
              </div>
              <div class="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80">
                <span class="text-[11px] text-zinc-500 block">Câmbio / Combustível</span>
                <span class="text-sm font-bold text-white">${v.transmission} • ${v.fuel}</span>
              </div>
              <div class="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80">
                <span class="text-[11px] text-zinc-500 block">Cor / Situação</span>
                <span class="text-sm font-bold text-white">${v.color || "Original"}</span>
              </div>
            </div>

            <h4 class="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5">Itens de Série, Opcionais & Laudo</h4>
            <div class="flex flex-wrap gap-2">
              ${(v.options || [])
                .map(
                  (opt) => `
                <span class="px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-emerald-400"></span> ${opt}
                </span>
              `
                )
                .join("")}
            </div>
          </div>

          <!-- CARTÃO OFICIAL DA LOJA PARCEIRA VERIFICADA (CONFIANÇA E TRANSPARÊNCIA TOTAL) -->
          <div class="glass-panel rounded-2xl p-5 border-2 border-blue-600/50 space-y-3.5">
            <div class="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-3">
              <div class="flex items-center gap-3">
                ${
                  storeProfile.logoImage
                    ? `<img src="${storeProfile.logoImage}" alt="Logo ${storeProfile.name}" class="w-12 h-12 rounded-2xl object-cover border border-zinc-700 bg-white shadow-lg shrink-0" />`
                    : `<div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-700 to-emerald-600 flex items-center justify-center text-white keep-white-text text-xl font-black shadow-lg shrink-0">
                         🏪
                       </div>`
                }
                <div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-[10px] font-black uppercase">
                      ✔ Loja Parceira Verificada MT Car
                    </span>
                    <span class="text-[11px] font-bold text-amber-400">⭐ ${storeProfile.rating} • ${storeProfile.years}</span>
                  </div>
                  <h3 class="text-lg font-black text-white mt-0.5">${storeProfile.name}</h3>
                  <span class="text-xs text-zinc-400">📍 ${storeProfile.region}</span>
                </div>
              </div>
              <button
                type="button"
                onclick="MTCarsApp.openScheduleVisitModal('${v.id}')"
                class="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs shadow transition flex items-center gap-1.5 shrink-0"
              >
                <span>📅 Agendar Visita nesta Loja</span>
              </button>
            </div>

            <p class="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              ${storeProfile.bio}
            </p>

            ${(() => {
              const storeImgs = [
                ...(storeProfile.coverImage ? [storeProfile.coverImage] : []),
                ...(Array.isArray(storeProfile.storePhotos) ? storeProfile.storePhotos : [])
              ];
              if (!storeImgs.length) return "";
              const escStoreName = (storeProfile.name || "").replace(/'/g, "\\'");
              return `
                <div class="space-y-1.5">
                  <span class="text-[10px] font-black uppercase tracking-wider text-blue-400 block">
                    📸 Conheça a Estrutura da Loja (${storeImgs.length} ${storeImgs.length === 1 ? "foto" : "fotos"} — clique p/ ampliar)
                  </span>
                  <div class="flex gap-2 overflow-x-auto pb-1">
                    ${storeImgs
                      .map(
                        (sImg, sIdx) => `
                        <button
                          type="button"
                          onclick="MTCarsApp.openStorePhotoLightbox('${escStoreName}', ${sIdx})"
                          class="w-24 h-16 rounded-xl overflow-hidden border border-zinc-700 hover:border-amber-400 transition shrink-0"
                        >
                          <img src="${sImg}" alt="Loja ${storeProfile.name} ${sIdx + 1}" class="w-full h-full object-cover" />
                        </button>
                      `
                      )
                      .join("")}
                  </div>
                </div>
              `;
            })()}

            <div class="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300 flex items-start gap-2">
              <span class="text-sm leading-none">🤝</span>
              <span>
                <strong>Como funciona com a MT Car:</strong> Nós fazemos a divulgação oficial e o seu <strong>agendamento VIP</strong> com atendimento prioritário. Toda a <strong>negociação final, financiamento, alienação e documentação</strong> são fechados diretamente com o lojista <strong>${storeProfile.name}</strong>!
              </span>
            </div>
          </div>

          <div class="glass-panel rounded-2xl p-5 border-2 border-amber-500/40">
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <i data-lucide="award" class="w-4 h-4"></i> Comparativo Oficial Tabela FIPE (${v.fipeCode || "Mato Grosso"})
              </span>
              <span class="text-xs font-extrabold text-emerald-400">Economia imediata de ${formatBRL(Math.max(0, fipeDiff))}</span>
            </div>
            <div class="grid grid-cols-2 gap-4 mt-3">
              <div class="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <span class="text-xs text-zinc-400 block">Preço Médio FIPE no MT</span>
                <span class="text-lg font-bold text-white">${formatBRL(v.priceFipe)}</span>
              </div>
              <div class="p-3 rounded-xl bg-zinc-950 border border-emerald-500/50">
                <span class="text-xs text-emerald-400 font-bold block">Valor Anunciado na Loja</span>
                <span class="text-lg font-extrabold text-white">${formatBRL(v.priceSale)}</span>
              </div>
            </div>
          </div>

          <!-- MÓDULO EXCLUSIVO: 4 FORMAS DE NEGOCIAÇÃO DIRETO COM A LOJA PARCEIRA -->
          <div class="glass-panel rounded-2xl p-5 border-2 border-blue-500/40 space-y-4">
            <div class="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <span class="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                💳 FORMAS DE NEGOCIAÇÃO DIRETO COM A LOJA
              </span>
              <span class="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-extrabold">
                Fechamento com o Lojista
              </span>
            </div>

            <!-- Alerta Transparente: Alienação e Financiamento Direto na Loja -->
            <div class="p-3 rounded-xl bg-blue-950/40 border border-blue-500/40 text-[11px] text-blue-200 flex items-start gap-2.5">
              <span class="text-base leading-none">⚖️</span>
              <p class="leading-relaxed">
                <strong>Transparência Total:</strong> Financiamento, alienação e fechamento são realizados diretamente pela loja parceira <strong>${storeProfile.name}</strong>. Por lei, o veículo aceita apenas uma alienação (Financiamento Bancário <strong>OU</strong> Carta de Crédito Contemplada).
              </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <!-- 1. À Vista -->
              <div class="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1">
                <div class="flex items-center gap-2 text-white font-extrabold">
                  <span class="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs">💵</span>
                  <span>1. Pagamento À Vista</span>
                </div>
                <p class="text-[11px] text-zinc-400 leading-snug">
                  TED ou PIX diretamente na conta da loja parceira no ato da transferência segura do veículo.
                </p>
              </div>

              <!-- 2. Financiamento -->
              <div class="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1">
                <div class="flex items-center gap-2 text-white font-extrabold">
                  <span class="w-6 h-6 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs">🏦</span>
                  <span>2. Financiamento na Loja</span>
                </div>
                <p class="text-[11px] text-zinc-400 leading-snug">
                  A loja parceira aprova sua ficha com os principais bancos (Santander, BV, Safra, Itaú, Sicredi) em até 60x com alienação direta.
                </p>
              </div>

              <!-- 3. Cartas de Crédito Contempladas -->
              <div class="p-3.5 rounded-xl bg-zinc-950 border-2 border-amber-500/50 space-y-1.5 sm:col-span-2">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <div class="flex items-center gap-2 text-white font-extrabold">
                    <span class="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center text-xs">📜</span>
                    <span class="text-amber-300">3. Cartas de Crédito Contempladas (Consórcio)</span>
                  </div>
                  <span class="px-2 py-0.5 rounded bg-amber-500 text-zinc-950 font-black text-[10px] uppercase">
                    Aceitamos & Comercializamos
                  </span>
                </div>
                <p class="text-[11px] text-zinc-300 leading-relaxed">
                  <strong>• Já tem carta contemplada?</strong> O faturamento e alienação são feitos direto entre a loja e sua administradora.<br>
                  <strong>• Quer adquirir uma carta contemplada?</strong> Nossos cooperados também apresentam cotas contempladas disponíveis para compra.
                </p>
              </div>

              <!-- 4. Carros na Troca -->
              <div class="p-3.5 rounded-xl bg-zinc-950 border-2 border-emerald-500/50 space-y-1.5 sm:col-span-2">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <div class="flex items-center gap-2 text-white font-extrabold">
                    <span class="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs">🔄</span>
                    <span class="text-emerald-300">4. Carro ou Moto na Troca (Sob Avaliação na Loja)</span>
                  </div>
                  <span class="px-2 py-0.5 rounded bg-emerald-500 text-zinc-950 font-black text-[10px] uppercase">
                    Avaliação Presencial
                  </span>
                </div>
                <p class="text-[11px] text-zinc-300 leading-relaxed">
                  Agende sua visita para levar seu usado até a loja parceira e receber uma avaliação presencial justa para abater na entrada ou na diferença da carta!
                </p>
              </div>
            </div>
          </div>
        </div>

        <div class="lg:col-span-5">
          <div class="glass-panel rounded-2xl p-6 border-2 border-blue-600/50 sticky top-4 space-y-5 shadow-2xl">
            <div class="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1 mb-1">
                  <span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span> Conectado à Central MT Cars
                </span>
                <h3 class="text-xl font-extrabold text-white">Simulador de Condições MT</h3>
                <p class="text-xs text-zinc-400">Escolha como prefere negociar este veículo</p>
              </div>
            </div>

            <!-- Seletor de Modalidade: Financiamento vs Carta Contemplada -->
            <div class="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-zinc-950 border border-zinc-800">
              <button
                type="button"
                id="btn-mode-financiamento"
                onclick="MTCarsApp.onSimulatorChange('mode', 'financiamento')"
                class="py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  state.simulator.mode !== 'carta'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-zinc-400 hover:text-white'
                }"
              >
                <span>🏦 Financiamento</span>
              </button>
              <button
                type="button"
                id="btn-mode-carta"
                onclick="MTCarsApp.onSimulatorChange('mode', 'carta')"
                class="py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  state.simulator.mode === 'carta'
                    ? 'bg-amber-500 text-zinc-950 shadow-md'
                    : 'text-zinc-400 hover:text-white'
                }"
              >
                <span>📜 Carta Contemplada</span>
              </button>
            </div>

            <!-- BLOCO 1: MODO FINANCIAMENTO BANCÁRIO -->
            <div id="sim-box-financiamento" class="${state.simulator.mode === 'carta' ? 'hidden' : 'space-y-4'}">
              <div class="space-y-2">
                <div class="flex justify-between items-center">
                  <label class="text-xs font-bold uppercase tracking-wider text-zinc-300">💰 Entrada em Dinheiro (R$)</label>
                  <span id="sim-down-badge" class="text-base font-extrabold text-amber-400">${formatBRL(state.simulator.downPayment)}</span>
                </div>
                <input
                  id="sim-down-slider"
                  type="range"
                  min="0"
                  max="${Math.round(v.priceSale * 0.9)}"
                  step="1000"
                  value="${state.simulator.downPayment}"
                  oninput="MTCarsApp.onSimulatorChange('slider', this.value)"
                  class="mtcars-slider"
                />
                <div class="flex items-center gap-2 pt-1">
                  <span class="text-xs text-zinc-400">Digitar valor exato: R$</span>
                  <input
                    id="sim-down-input"
                    type="number"
                    step="1000"
                    min="0"
                    max="${v.priceSale}"
                    value="${state.simulator.downPayment}"
                    oninput="MTCarsApp.onSimulatorChange('input', this.value)"
                    class="flex-1 bg-zinc-950 border border-zinc-700 focus:border-blue-500 rounded-xl px-3 py-2 text-sm font-bold text-white outline-none"
                  />
                </div>
              </div>

              <div class="space-y-2">
                <label class="text-xs font-bold uppercase tracking-wider text-zinc-300 block">📅 Prazo de Pagamento</label>
                <div class="grid grid-cols-5 gap-2" id="sim-months-buttons">
                  ${[12, 24, 36, 48, 60]
                    .map(
                      (m) => `
                    <button
                      type="button"
                      onclick="MTCarsApp.onSimulatorChange('months', ${m})"
                      data-months="${m}"
                      class="sim-month-btn py-2.5 rounded-xl font-bold text-xs border transition ${
                        m === state.simulator.installments
                          ? "bg-blue-700 border-blue-500 text-white shadow-lg shadow-blue-700/30"
                          : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-600"
                      }"
                    >
                      ${m}x
                    </button>
                  `
                    )
                    .join("")}
                </div>
              </div>

              <div class="p-4 rounded-2xl bg-zinc-950 border-2 border-emerald-500/50 space-y-2">
                <div class="flex items-center justify-between text-xs text-zinc-400">
                  <span>Saldo a Financiar pelo Banco:</span>
                  <span id="sim-financed-amount" class="font-bold text-white">${formatBRL(Math.max(0, v.priceSale - state.simulator.downPayment - (state.simulator.hasTradeIn ? Number(state.simulator.tradeInValue) || 0 : 0)))}</span>
                </div>
                <div class="flex items-baseline justify-between pt-1">
                  <span id="sim-result-months-label" class="text-sm font-bold text-white">${state.simulator.installments}x fixas de:</span>
                  <span id="sim-result-installment" class="text-3xl font-black text-emerald-400">${formatBRL(installmentVal)}</span>
                </div>
                <p class="text-[11px] text-zinc-400">
                  *Carro alienado ao banco parceiro. Taxa média referencial de 1,49% a.m. sujeita a análise de CPF/CNPJ.
                </p>
              </div>
            </div>

            <!-- BLOCO 2: MODO CARTA DE CRÉDITO CONTEMPLADA (CONSÓRCIO) -->
            <div id="sim-box-carta" class="${state.simulator.mode === 'carta' ? 'space-y-4' : 'hidden space-y-4'}">
              <div class="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-3">
                <div class="flex items-center gap-2 text-amber-300 font-extrabold text-sm">
                  <span>📜</span>
                  <span>Alienação Direta na Administradora do Consórcio</span>
                </div>
                <p class="text-xs text-zinc-300 leading-relaxed">
                  Não envolve banco financiador. O veículo é faturado diretamente pela cota contemplada do seu consórcio ou de uma cota que você comprar com a MT Car.
                </p>
                <div class="space-y-2.5 pt-2 border-t border-amber-500/30">
                  <div>
                    <label class="text-[11px] font-bold text-zinc-300 block mb-1">Administradora do Consórcio</label>
                    <input
                      id="sim-consortium-admin"
                      type="text"
                      placeholder="Ex: Porto Seguro, Sicredi, Caixa, Bradesco, Rodobens..."
                      value="${state.simulator.consortiumAdmin || ''}"
                      oninput="MTCarsApp.onSimulatorChange('consortiumAdmin', this.value)"
                      class="w-full bg-zinc-950 border border-zinc-700 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>
                  <div class="grid grid-cols-2 gap-2">
                    <div>
                      <label class="text-[11px] font-bold text-zinc-300 block mb-1">Valor da Carta (R$)</label>
                      <input
                        id="sim-consortium-value"
                        type="number"
                        step="1000"
                        placeholder="Ex: 85000"
                        value="${state.simulator.consortiumValue || ''}"
                        oninput="MTCarsApp.onSimulatorChange('consortiumValue', this.value)"
                        class="w-full bg-zinc-950 border border-zinc-700 focus:border-amber-500 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none"
                      />
                    </div>
                    <div>
                      <label class="text-[11px] font-bold text-zinc-300 block mb-1">Situação da Carta</label>
                      <select
                        id="sim-consortium-status"
                        onchange="MTCarsApp.onSimulatorChange('consortiumStatus', this.value)"
                        class="w-full bg-zinc-950 border border-zinc-700 focus:border-amber-500 rounded-xl px-2.5 py-2 text-xs text-white outline-none"
                      >
                        <option value="tenho_carta">Já tenho cota contemplada</option>
                        <option value="quero_comprar">Quero comprar cota da MT Car</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Resumo da Carta vs Valor do Carro -->
              <div class="p-4 rounded-2xl bg-zinc-950 border-2 border-amber-500/50 space-y-2 text-xs">
                <div class="flex items-center justify-between text-zinc-300">
                  <span>Valor do Carro:</span>
                  <strong class="text-white text-sm">${formatBRL(v.priceSale)}</strong>
                </div>
                <div class="flex items-center justify-between text-zinc-300">
                  <span>Crédito da Carta Contemplada:</span>
                  <strong id="sim-carta-val-label" class="text-amber-400 text-sm">${formatBRL(Number(state.simulator.consortiumValue) || 0)}</strong>
                </div>
                <div class="flex items-center justify-between pt-1 border-t border-zinc-800 text-sm">
                  <span id="sim-carta-diff-title" class="font-bold text-zinc-200">Diferença a complementar:</span>
                  <span id="sim-carta-diff-val" class="font-extrabold text-emerald-400">
                    ${formatBRL(Math.max(0, v.priceSale - (Number(state.simulator.consortiumValue) || 0) - (state.simulator.hasTradeIn ? Number(state.simulator.tradeInValue) || 0 : 0)))}
                  </span>
                </div>
                <p class="text-[11px] text-zinc-400 pt-1">
                  *Essa diferença pode ser paga à vista via PIX ou coberta pelo seu veículo na troca.
                </p>
              </div>
            </div>

            <!-- OPÇÃO DE TROCA (VÁLIDA PARA AMBAS AS MODALIDADES) -->
            <div class="p-4 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-3">
              <label class="flex items-center gap-3 cursor-pointer select-none">
                <input
                  id="sim-tradein-check"
                  type="checkbox"
                  ${state.simulator.hasTradeIn ? 'checked' : ''}
                  onchange="MTCarsApp.onSimulatorChange('tradeInToggle', this.checked)"
                  class="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                />
                <span class="text-sm font-bold text-white flex items-center gap-1.5">
                  🔄 Quero dar meu veículo usado na troca (sob avaliação)
                </span>
              </label>

              <div id="sim-tradein-fields" class="${state.simulator.hasTradeIn ? '' : 'hidden'} space-y-3 pt-2 border-t border-zinc-800/80">
                <div>
                  <label class="text-[11px] text-zinc-400 block mb-1">Qual seu carro atual? (Marca / Modelo / Ano)</label>
                  <input
                    id="sim-tradein-model"
                    type="text"
                    placeholder="Ex: Gol G7 2019 ou Onix LTZ 2020"
                    value="${state.simulator.tradeInModel || ''}"
                    oninput="MTCarsApp.onSimulatorChange('tradeInModel', this.value)"
                    class="w-full bg-zinc-900 border border-zinc-700 focus:border-amber-500 rounded-xl px-3 py-2 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label class="text-[11px] text-zinc-400 block mb-1">Valor pretendido no seu usado (R$)</label>
                  <input
                    id="sim-tradein-value"
                    type="number"
                    step="1000"
                    placeholder="Ex: 55000"
                    value="${state.simulator.tradeInValue || ''}"
                    oninput="MTCarsApp.onSimulatorChange('tradeInValue', this.value)"
                    class="w-full bg-zinc-900 border border-zinc-700 focus:border-amber-500 rounded-xl px-3 py-2 text-sm text-white outline-none"
                  />
                </div>
              </div>
            </div>

            <div class="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 flex items-center gap-2">
              <i data-lucide="radio" class="w-4 h-4 shrink-0 text-amber-400"></i>
              <span><strong>Radar Ativo:</strong> Nossos consultores já recebem seus dados no mesmo instante.</span>
            </div>

            <button
              type="button"
              onclick="MTCarsApp.openScheduleVisitModal('${v.id}')"
              class="w-full py-3.5 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm shadow-xl flex items-center justify-center gap-2 transition"
            >
              <span>📅 Agendar Visita VIP na Loja (${storeProfile.name})</span>
            </button>

            <button
              onclick="MTCarsApp.requestSpecialistFromSimulator('${v.id}')"
              class="w-full py-3 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs shadow flex items-center justify-center gap-2 transition"
            >
              <i data-lucide="message-circle" class="w-4 h-4"></i>
              <span id="btn-submit-sim-text">Enviar Pré-Simulação p/ Consultor MT Car</span>
            </button>
          </div>
        </div>
      </div>
    `;

    modal.classList.remove("hidden");
    modal.classList.add("flex");
    if (window.lucide) window.lucide.createIcons();
  }

  function closeVehicleDetailModal() {
    const modal = document.getElementById("vehicle-detail-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
    state.activeVehicleModalId = null;
  }

  function onSimulatorChange(field, value) {
    const v = state.vehicles.find((item) => item.id === state.activeVehicleModalId);
    if (!v) return;

    if (field === "mode") {
      state.simulator.mode = value; // "financiamento" ou "carta"
      const boxFin = document.getElementById("sim-box-financiamento");
      const boxCarta = document.getElementById("sim-box-carta");
      const btnFin = document.getElementById("btn-mode-financiamento");
      const btnCarta = document.getElementById("btn-mode-carta");
      const btnSubmitText = document.getElementById("btn-submit-sim-text");

      if (value === "carta") {
        if (boxFin) boxFin.classList.add("hidden");
        if (boxCarta) boxCarta.classList.remove("hidden");
        if (btnFin) {
          btnFin.className = "py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 text-zinc-400 hover:text-white";
        }
        if (btnCarta) {
          btnCarta.className = "py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 bg-amber-500 text-zinc-950 shadow-md";
        }
        if (btnSubmitText) {
          btnSubmitText.textContent = "Validar Carta de Crédito Contemplada no WhatsApp";
        }
      } else {
        if (boxFin) boxFin.classList.remove("hidden");
        if (boxCarta) boxCarta.classList.add("hidden");
        if (btnFin) {
          btnFin.className = "py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 bg-blue-600 text-white shadow-md";
        }
        if (btnCarta) {
          btnCarta.className = "py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 text-zinc-400 hover:text-white";
        }
        if (btnSubmitText) {
          btnSubmitText.textContent = "Aprovar Esta Simulação no WhatsApp";
        }
      }
    } else if (field === "slider" || field === "input") {
      const numeric = Math.max(0, Math.min(v.priceSale, Number(value) || 0));
      state.simulator.downPayment = numeric;
      const slider = document.getElementById("sim-down-slider");
      const input = document.getElementById("sim-down-input");
      const badge = document.getElementById("sim-down-badge");
      if (field === "slider" && input) input.value = numeric;
      if (field === "input" && slider) slider.value = numeric;
      if (badge) badge.textContent = formatBRL(numeric);
    } else if (field === "months") {
      state.simulator.installments = Number(value);
      document.querySelectorAll(".sim-month-btn").forEach((btn) => {
        const m = Number(btn.getAttribute("data-months"));
        if (m === state.simulator.installments) {
          btn.className = "sim-month-btn py-2.5 rounded-xl font-bold text-xs border transition bg-blue-700 border-blue-500 text-white shadow-lg shadow-blue-700/30";
        } else {
          btn.className = "sim-month-btn py-2.5 rounded-xl font-bold text-xs border transition bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-600";
        }
      });
    } else if (field === "tradeInToggle") {
      state.simulator.hasTradeIn = Boolean(value);
      const box = document.getElementById("sim-tradein-fields");
      if (box) {
        box.classList.toggle("hidden", !state.simulator.hasTradeIn);
      }
    } else if (field === "tradeInModel") {
      state.simulator.tradeInModel = value;
    } else if (field === "tradeInValue") {
      state.simulator.tradeInValue = Number(value) || 0;
    } else if (field === "consortiumAdmin") {
      state.simulator.consortiumAdmin = value;
    } else if (field === "consortiumValue") {
      state.simulator.consortiumValue = Number(value) || 0;
    } else if (field === "consortiumStatus") {
      state.simulator.consortiumStatus = value;
    }

    const tradeCredit = state.simulator.hasTradeIn ? Number(state.simulator.tradeInValue) || 0 : 0;

    // Atualiza cálculos do MODO FINANCIAMENTO
    const totalEntryFin = Number(state.simulator.downPayment) + tradeCredit;
    const financed = Math.max(0, v.priceSale - totalEntryFin);
    const installmentVal = calculateInstallment(v.priceSale, totalEntryFin, state.simulator.installments);

    const finEl = document.getElementById("sim-financed-amount");
    const monthsLbl = document.getElementById("sim-result-months-label");
    const instEl = document.getElementById("sim-result-installment");

    if (finEl) finEl.textContent = formatBRL(financed);
    if (monthsLbl) monthsLbl.textContent = `${state.simulator.installments}x fixas de:`;
    if (instEl) instEl.textContent = formatBRL(installmentVal);

    // Atualiza cálculos do MODO CARTA CONTEMPLADA
    const cartaVal = Number(state.simulator.consortiumValue) || 0;
    const cartaDiff = Math.max(0, v.priceSale - cartaVal - tradeCredit);
    const cartaValLabel = document.getElementById("sim-carta-val-label");
    const cartaDiffVal = document.getElementById("sim-carta-diff-val");
    if (cartaValLabel) cartaValLabel.textContent = formatBRL(cartaVal);
    if (cartaDiffVal) cartaDiffVal.textContent = formatBRL(cartaDiff);

    const isCarta = state.simulator.mode === "carta";
    const simPayload = {
      mode: isCarta ? "carta_contemplada" : "financiamento_bancario",
      downPayment: state.simulator.downPayment,
      installments: state.simulator.installments,
      installmentValue: installmentVal,
      hasTradeIn: state.simulator.hasTradeIn,
      tradeInModel: state.simulator.tradeInModel,
      tradeInValue: state.simulator.tradeInValue,
      consortiumAdmin: state.simulator.consortiumAdmin,
      consortiumValue: state.simulator.consortiumValue,
      consortiumStatus: state.simulator.consortiumStatus || "tenho_carta"
    };

    const tradeText = state.simulator.hasTradeIn && state.simulator.tradeInModel
      ? ` + Troca: ${state.simulator.tradeInModel} (${formatBRL(state.simulator.tradeInValue || 0)})`
      : "";

    const actionText = isCarta
      ? `📜 Simulando Carta Contemplada (${v.title}): Cota ${formatBRL(cartaVal)} (${state.simulator.consortiumAdmin || "Consórcio"})${tradeText}`
      : `💰 Simulando Financiamento Bancário (${v.title}): Entrada ${formatBRL(state.simulator.downPayment)} • ${state.simulator.installments}x de ${formatBRL(installmentVal)}${tradeText}`;

    trackVisitorAction(actionText, v, simPayload);
  }

  function requestSpecialistFromSimulator(vehicleId) {
    const v = state.vehicles.find((item) => item.id === vehicleId);
    if (!v) return;
    const clientName = state.currentClient ? state.currentClient.name : "Cliente MT Cars";
    const tradeInfo = state.simulator.hasTradeIn && state.simulator.tradeInModel
      ? ` e dando meu usado na troca (${state.simulator.tradeInModel} - ${formatBRL(state.simulator.tradeInValue)})`
      : "";

    let msg = "";
    if (state.simulator.mode === "carta") {
      const cartaVal = Number(state.simulator.consortiumValue) || 0;
      const adminName = state.simulator.consortiumAdmin ? `da ${state.simulator.consortiumAdmin}` : "de consórcio";
      const statusText = state.simulator.consortiumStatus === "quero_comprar"
        ? "Tenho interesse em comprar uma Carta de Crédito Contemplada da MT Car"
        : `Tenho uma Carta de Crédito Contemplada ${adminName} no valor de *${formatBRL(cartaVal)}*`;

      msg = `Olá Central MT Cars! Sou *${clientName}* (${state.currentClient?.city || "MT"}). Tenho interesse no veículo *${v.title} (${v.ref})* de ${formatBRL(v.priceSale)}. ${statusText}${tradeInfo}. Quero alinhar o faturamento e liberação!`;
    } else {
      msg = `Olá Central MT Cars! Sou *${clientName}* (${state.currentClient?.city || "MT"}). Acabei de simular no site o *Financiamento Bancário* do veículo *${v.title} (${v.ref})* de ${formatBRL(v.priceSale)} com entrada de *${formatBRL(state.simulator.downPayment)}*${tradeInfo} em *${state.simulator.installments}x*. Quero avançar na aprovação!`;
    }

    showToast("✅ Simulação registrada! Nossos consultores já receberam sua solicitação ao vivo.", "emerald");
    window.open(`https://wa.me/5565999110101?text=${encodeURIComponent(msg)}`, "_blank");
  }

  // =========================================================================
  // "ISCA INTELIGENTE" (MODAL GATE DE CAPTURA DE LEAD - 12 SEGUNDOS OU CLIQUE)
  // =========================================================================
  function initSmartLeadGateTimer() {
    setTimeout(() => {
      if (!state.currentClient && state.viewMode === "public" && !state.gateTimerTriggered) {
        state.gateTimerTriggered = true;
        openLeadGateModal("Desbloqueie as Melhores Ofertas e o Simulador Oficial MT Cars");
      }
    }, 12000);
  }

  function openLeadGateModal(customTitle) {
    const modal = document.getElementById("lead-gate-modal");
    const titleEl = document.getElementById("lead-gate-title");
    if (titleEl && customTitle) titleEl.textContent = customTitle;
    if (modal) {
      modal.classList.remove("hidden");
      modal.classList.add("flex");
    }
  }

  function closeLeadGateModal() {
    const modal = document.getElementById("lead-gate-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
  }

  // Transmite ao vivo mesmo enquanto o cliente está digitando no Gate!
  function onGateLiveTyping() {
    const name = document.getElementById("gate-name-input")?.value || "";
    const phone = document.getElementById("gate-phone-input")?.value || "";
    const city = document.getElementById("gate-city-select")?.value || "Cuiabá";
    if (name.length > 1 || phone.length > 3) {
      trackVisitorAction(`⌨️ Digitando na Isca Inteligente: "${name}" • ${phone || "..."} (${city}-MT)`);
    }
  }

  function submitLeadGateForm(event) {
    if (event) event.preventDefault();
    const nameInput = document.getElementById("gate-name-input");
    const phoneInput = document.getElementById("gate-phone-input");
    const citySelect = document.getElementById("gate-city-select");

    const name = (nameInput?.value || "").trim();
    const whatsapp = (phoneInput?.value || "").trim();
    const city = (citySelect?.value || "").trim() || "Cuiabá";

    if (name.length < 2 || whatsapp.replace(/\D/g, "").length < 10) {
      showToast("⚠️ Informe seu Nome e seu WhatsApp com DDD (65 ou 66) para continuar.", "amber");
      return;
    }

    const clientData = {
      name,
      whatsapp,
      city,
      capturedAt: Date.now()
    };

    state.currentClient = clientData;
    state.detectedCity = city;
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER_LEAD, JSON.stringify(clientData));

    loadStateFromStorage();
    ensureLiveSessionVisitor();
    const vis = state.visitors.find((v) => v.id === LIVE_CLIENT_VISITOR_ID);
    const currentVeh = state.vehicles.find((v) => v.id === (state.pendingVehicleAfterGate || vis?.currentVehicleId || "veh_101")) || state.vehicles[0];

    if (vis) {
      vis.name = `${name} (Sua Aba Ao Vivo)`;
      vis.whatsapp = whatsapp;
      vis.city = city;
      vis.isIdentified = true;
      vis.online = true;
      vis.lastSeenAt = Date.now();
      vis.lastUpdateStr = new Date().toLocaleTimeString("pt-BR");
      vis.currentVehicleId = currentVeh.id;
      vis.currentAction = `🎯 Acabou de desbloquear a Isca Inteligente com WhatsApp (${city} - MT)`;
    }

    let crmLead = state.leads.find((l) => l.visitorId === LIVE_CLIENT_VISITOR_ID || l.whatsapp === whatsapp);
    if (!crmLead) {
      crmLead = {
        id: "lead_" + Date.now(),
        visitorId: LIVE_CLIENT_VISITOR_ID,
        name,
        whatsapp,
        city,
        stage: "visiting",
        vehicleId: currentVeh.id,
        vehicleTitle: currentVeh.title,
        vehiclePrice: currentVeh.priceSale,
        downPayment: Math.round(currentVeh.priceSale * 0.3),
        installments: 48,
        tradeIn: "Ainda não informado",
        sellerId: null,
        sellerName: "Aguardando Vendedor",
        createdAt: "Agora mesmo",
        notes: `Lead capturado na Isca Inteligente navegando de ${city} - MT.`
      };
      state.leads.unshift(crmLead);
      state.stats.leadsCapturedToday = (Number(state.stats.leadsCapturedToday) || 34) + 1;
    }

    state.liveFeed.unshift({
      id: "feed_" + Date.now(),
      time: new Date().toLocaleTimeString("pt-BR"),
      visitorName: name,
      text: `🎯 Liberou WhatsApp na Isca Inteligente: ${whatsapp} (${city}-MT)`
    });

    persistAll();
    window.MTCarsRealtime.playSound("lead_captured");
    window.MTCarsRealtime.emit("LEAD_CAPTURED", { visitorId: LIVE_CLIENT_VISITOR_ID, clientData });

    closeLeadGateModal();
    updateClientHeaderStatus();
    renderPublicVitrine();
    updateDemoBarBadges();
    initScrollAnimations();

    showToast(`🎉 Bem-vindo(a), ${name}! Simulador Oficial e ofertas de ${city}-MT liberados.`, "emerald");

    if (state.pendingVehicleAfterGate) {
      const targetId = state.pendingVehicleAfterGate;
      state.pendingVehicleAfterGate = null;
      const targetVeh = state.vehicles.find((v) => v.id === targetId);
      if (targetVeh) showVehicleDetailModal(targetVeh);
    }
  }

  function updateClientHeaderStatus() {
    const badge = document.getElementById("header-client-badge");
    if (!badge) return;
    if (state.currentClient) {
      badge.innerHTML = `
        <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
        <span class="truncate max-w-[140px]">${state.currentClient.name} (${state.currentClient.city})</span>
      `;
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }

  // =========================================================================
  // MOTOR DO ROBÔ DE RETARGETING WHATSAPP (DISPARO AUTOMÁTICO NA SAÍDA DO SITE)
  // =========================================================================
  function findRecommendedAlternativeVehicle(lastVehicle, visitedHistoryIds = []) {
    const available = state.vehicles.filter((v) => v.status === "Disponível" && v.id !== lastVehicle.id);
    if (!available.length) return lastVehicle;

    const sameCategoryNotFocused = available.filter(
      (v) => v.category === lastVehicle.category && !visitedHistoryIds.includes(v.id)
    );
    if (sameCategoryNotFocused.length > 0) {
      sameCategoryNotFocused.sort((a, b) => Math.abs(a.priceSale - lastVehicle.priceSale) - Math.abs(b.priceSale - lastVehicle.priceSale));
      return sameCategoryNotFocused[0];
    }

    const sameCategory = available.filter((v) => v.category === lastVehicle.category);
    if (sameCategory.length > 0) {
      sameCategory.sort((a, b) => Math.abs(a.priceSale - lastVehicle.priceSale) - Math.abs(b.priceSale - lastVehicle.priceSale));
      return sameCategory[0];
    }

    available.sort((a, b) => Math.abs(a.priceSale - lastVehicle.priceSale) - Math.abs(b.priceSale - lastVehicle.priceSale));
    return available[0];
  }

  async function triggerExitRetargetingBot(targetVisitorId = null) {
    loadStateFromStorage();

    let visitor = null;
    if (targetVisitorId) {
      visitor = state.visitors.find((v) => v.id === targetVisitorId);
    }
    if (!visitor) {
      visitor = state.visitors.find(
        (v) => v.id === LIVE_CLIENT_VISITOR_ID && !v.lockedBySellerId
      );
    }
    if (!visitor) {
      visitor = state.visitors.find((v) => v.isIdentified && !v.lockedBySellerId);
    }
    if (!visitor) {
      visitor = state.visitors[0];
    }
    if (!visitor) return;

    if (visitor.lockedBySellerId) {
      showToast(`🔒 ${visitor.name} já foi assumido por ${visitor.lockedBySellerName}. O Robô não interfere em cliente já atendido!`, "amber");
      return;
    }

    const nowStr = new Date().toLocaleTimeString("pt-BR");
    visitor.online = false;
    visitor.lastSeenAt = Date.now() - 60000;
    visitor.lastUpdateStr = nowStr;
    visitor.botTriggered = true;

    const lastVeh = state.vehicles.find((v) => v.id === visitor.currentVehicleId) || state.vehicles[0];
    const visitedIds = (visitor.history || []).map((h) => h.vehicleId);
    const suggestedVeh = findRecommendedAlternativeVehicle(lastVeh, visitedIds);

    visitor.currentAction = `🔴 Saiu do site • 🤖 Robô enviou sugestão no WhatsApp: ${suggestedVeh.title}`;

    const downVal = visitor.simulation?.downPayment
      ? formatBRL(visitor.simulation.downPayment)
      : formatBRL(Math.round(lastVeh.priceSale * 0.3));

    const template = state.botConfig.template || window.MTCarsData.INITIAL_BOT_CONFIG.template;
    const linkCarro = `https://mtcars.com.br/oferta/${suggestedVeh.ref.replace("#", "")}`;
    const cleanName = visitor.name.replace("🖥️ SUA ABA DE VITRINE", "Visitante VIP").replace("(Sua Aba Ao Vivo)", "").trim();
    const cleanPhone = visitor.whatsapp.includes("Aguardando") ? "(65) 99988-7766" : visitor.whatsapp;

    const finalMessage = template
      .replace(/\{nome\}/g, cleanName)
      .replace(/\{ultimo_carro\}/g, `${lastVeh.title} (${lastVeh.year})`)
      .replace(/\{cidade_ultimo\}/g, `${lastVeh.city} - MT`)
      .replace(/\{carro_sugerido\}/g, `${suggestedVeh.title} (${suggestedVeh.year})`)
      .replace(/\{preco_sugerido\}/g, formatBRL(suggestedVeh.priceSale))
      .replace(/\{cidade_sugerido\}/g, `${suggestedVeh.city} - MT`)
      .replace(/\{link_carro\}/g, linkCarro)
      .replace(/\{entrada_cliente\}/g, downVal);

    let apiStatus = "SIMULADO EM TEMPO REAL (200 OK)";

    if (
      state.botConfig.enabled &&
      state.botConfig.instanceUrl &&
      !state.botConfig.instanceUrl.includes("mtcars-whatsapp.com.br")
    ) {
      try {
        const res = await fetch(state.botConfig.instanceUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: state.botConfig.apiKey || ""
          },
          body: JSON.stringify({
            number: cleanPhoneDigits(cleanPhone),
            text: finalMessage,
            visitorName: cleanName,
            lastVehicle: lastVeh.title,
            suggestedVehicle: suggestedVeh.title
          })
        });
        apiStatus = res.ok ? `API REAL DISPARADA (${res.status} OK)` : `FALLBACK LOCAL (HTTP ${res.status})`;
      } catch (_) {
        apiStatus = "DISPARADO NO MOTOR DEMO (200 OK)";
      }
    }

    const newLog = {
      id: "bot_log_" + Date.now(),
      timestamp: nowStr,
      clientName: cleanName,
      clientPhone: cleanPhone,
      clientCity: `${visitor.city} - MT`,
      lastVehicle: `${lastVeh.title} (${formatBRL(lastVeh.priceSale)})`,
      suggestedVehicle: `${suggestedVeh.title} (${formatBRL(suggestedVeh.priceSale)})`,
      suggestedCity: `${suggestedVeh.city} - MT`,
      downPayment: downVal,
      provider: state.botConfig.provider || "Evolution API",
      status: apiStatus,
      message: finalMessage
    };

    state.botLogs.unshift(newLog);
    state.stats.botDispatchesToday = (Number(state.stats.botDispatchesToday) || 19) + 1;

    state.liveFeed.unshift({
      id: "feed_" + Date.now(),
      time: nowStr,
      visitorName: cleanName,
      text: `🤖 Saiu do site olhando ${lastVeh.title} -> Robô enviou ${suggestedVeh.title} no WhatsApp!`
    });

    let crmLead = state.leads.find((l) => l.visitorId === visitor.id || l.whatsapp === cleanPhone);
    if (crmLead) {
      crmLead.stage = "bot_contacted";
      crmLead.notes = `Saiu olhando ${lastVeh.title}. Robô ofertou ${suggestedVeh.title} (${suggestedVeh.city}-MT) às ${nowStr}.`;
    } else {
      state.leads.unshift({
        id: "lead_" + Date.now(),
        visitorId: visitor.id,
        name: cleanName,
        whatsapp: cleanPhone,
        city: visitor.city,
        stage: "bot_contacted",
        vehicleId: suggestedVeh.id,
        vehicleTitle: suggestedVeh.title,
        vehiclePrice: suggestedVeh.priceSale,
        downPayment: visitor.simulation?.downPayment || Math.round(suggestedVeh.priceSale * 0.3),
        installments: visitor.simulation?.installments || 48,
        tradeIn: visitor.simulation?.tradeInModel || "Não informado",
        sellerId: null,
        sellerName: "Robô MT Cars (Aguardando Vendedor)",
        createdAt: `Hoje, ${nowStr.slice(0, 5)}`,
        notes: `Abordado automaticamente pelo Robô de Retargeting após sair do site.`
      });
    }

    persistAll();
    window.MTCarsRealtime.playSound("whatsapp_bot");
    window.MTCarsRealtime.emit("BOT_DISPATCHED", { log: newLog, visitorId: visitor.id });

    showWhatsAppSmartphoneNotification(newLog);
    updateDemoBarBadges();

    if (state.viewMode === "admin" && window.MTCarsAdmin) {
      window.MTCarsAdmin.renderActiveTab(visitor.id);
    }
  }

  function showWhatsAppSmartphoneNotification(logObj) {
    const container = document.getElementById("whatsapp-bot-notification-container");
    if (!container) return;

    const card = document.createElement("div");
    card.className = "whatsapp-popup-enter w-full max-w-md rounded-2xl bg-[#111b21] border-2 border-emerald-500/80 shadow-2xl overflow-hidden text-white pointer-events-auto";
    card.innerHTML = `
      <div class="bg-[#202c33] px-4 py-3 flex items-center justify-between border-b border-zinc-800">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center text-zinc-950 font-black text-xs shadow">
            MT
          </div>
          <div>
            <div class="flex items-center gap-1.5">
              <span class="text-xs font-extrabold text-emerald-400">🤖 ROBÔ WHATSAPP MT CARS</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">${logObj.timestamp}</span>
            </div>
            <span class="text-[11px] text-zinc-300 block">Para: <strong>${logObj.clientName}</strong> (${logObj.clientPhone})</span>
          </div>
        </div>
        <button onclick="this.closest('.whatsapp-popup-enter').remove()" class="text-zinc-400 hover:text-white p-1">
          ✕
        </button>
      </div>
      <div class="p-4 space-y-2.5 bg-[#0b141a]">
        <div class="flex flex-wrap gap-1.5 text-[10px]">
          <span class="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">Saiu de: ${logObj.lastVehicle}</span>
          <span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold">Sugeriu: ${logObj.suggestedVehicle}</span>
        </div>
        <div class="p-3 rounded-xl rounded-tl-none bg-[#005c4b] text-xs text-zinc-100 leading-relaxed shadow">
          ${logObj.message.replace(/\*([^*]+)\*/g, "<strong>$1</strong>")}
        </div>
        <div class="flex items-center justify-between pt-1">
          <span class="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
            ✔✔ Entregue via ${logObj.provider}
          </span>
          <a
            href="https://wa.me/${cleanPhoneDigits(logObj.clientPhone)}?text=${encodeURIComponent(logObj.message)}"
            target="_blank"
            class="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-[11px] transition"
          >
            Abrir no WhatsApp Real ↗
          </a>
        </div>
      </div>
    `;

    container.prepend(card);
    setTimeout(() => {
      if (card && card.parentNode) {
        card.remove();
      }
    }, 14000);
  }

  // =========================================================================
  // SIMULADOR DE NOVO CLIENTE ENTRANDO NO SITE (1 CLIQUE NA BARRA DEMO)
  // =========================================================================
  const DEMO_BUYER_PROFILES = [
    { name: "Agropecuária Bom Futuro (Sr. Dirceu)", whatsapp: "(66) 99915-8822", city: "Sorriso", tradeInModel: "Hilux SRV 2019", tradeInValue: 162000 },
    { name: "Dra. Larissa Albuquerque", whatsapp: "(65) 99944-7010", city: "Cuiabá", tradeInModel: "Renegade Longitude 2021", tradeInValue: 92000 },
    { name: "Fazenda São Judas (Tiago)", whatsapp: "(66) 99608-5511", city: "Sinop", tradeInModel: "Amarok Highline 2020", tradeInValue: 148000 },
    { name: "Empresário Gustavo Scheffer", whatsapp: "(66) 99972-1900", city: "Primavera do Leste", tradeInModel: "Corolla Cross XRE 2022", tradeInValue: 132000 },
    { name: "Eng. Bruno Maggi", whatsapp: "(65) 99931-6644", city: "Lucas do Rio Verde", tradeInModel: "Toro Ranch Diesel 2021", tradeInValue: 124000 },
    { name: "Transportadora Rota 163 (Paulo)", whatsapp: "(66) 99690-3322", city: "Rondonópolis", tradeInModel: "Strada Endurance 2022", tradeInValue: 74000 },
    { name: "Produtor Rural Henrique Bortolini", whatsapp: "(65) 99982-4090", city: "Nova Mutum", tradeInModel: "S10 LTZ Diesel 2019", tradeInValue: 145000 }
  ];

  function simulateNewIncomingVisitor() {
    loadStateFromStorage();
    const availableVehicles = state.vehicles.filter((v) => v.status === "Disponível");
    const randomVeh = availableVehicles[Math.floor(Math.random() * availableVehicles.length)] || state.vehicles[0];
    const randomOtherVeh = availableVehicles.find((v) => v.id !== randomVeh.id) || randomVeh;
    const profile = DEMO_BUYER_PROFILES[Math.floor(Math.random() * DEMO_BUYER_PROFILES.length)];

    const downPayment = Math.round((randomVeh.priceSale * (0.25 + Math.random() * 0.25)) / 5000) * 5000;
    const monthsOptions = [24, 36, 48];
    const installments = monthsOptions[Math.floor(Math.random() * monthsOptions.length)];
    const installmentValue = calculateInstallment(randomVeh.priceSale, downPayment, installments);
    const timeStr = new Date().toLocaleTimeString("pt-BR");

    const newVisId = "vis_sim_" + Date.now();
    const newVisitor = {
      id: newVisId,
      name: profile.name,
      whatsapp: profile.whatsapp,
      city: profile.city,
      isIdentified: true,
      online: true,
      lastSeenAt: Date.now(),
      lastUpdateStr: timeStr,
      enteredAt: Date.now(),
      currentVehicleId: randomVeh.id,
      currentAction: `🔥 Acabou de entrar e simular: ${randomVeh.title} (${formatBRL(randomVeh.priceSale)})`,
      history: [
        { vehicleId: randomOtherVeh.id, title: `${randomOtherVeh.title} (${randomOtherVeh.year})`, time: "há 1 min" },
        { vehicleId: randomVeh.id, title: `${randomVeh.title} (${randomVeh.year})`, time: timeStr }
      ],
      simulation: {
        downPayment,
        installments,
        installmentValue,
        hasTradeIn: true,
        tradeInModel: profile.tradeInModel,
        tradeInValue: profile.tradeInValue
      },
      lockedBySellerId: null,
      lockedBySellerName: null,
      lockedAt: null,
      botTriggered: false
    };

    state.visitors.unshift(newVisitor);

    state.leads.unshift({
      id: "lead_" + Date.now(),
      visitorId: newVisId,
      name: profile.name,
      whatsapp: profile.whatsapp,
      city: profile.city,
      stage: "visiting",
      vehicleId: randomVeh.id,
      vehicleTitle: randomVeh.title,
      vehiclePrice: randomVeh.priceSale,
      downPayment,
      installments,
      tradeIn: `${profile.tradeInModel} (${formatBRL(profile.tradeInValue)})`,
      sellerId: null,
      sellerName: "Aguardando Vendedor",
      createdAt: "Agora mesmo",
      notes: `Entrou ao vivo de ${profile.city}-MT olhando ${randomVeh.title}.`
    });

    state.liveFeed.unshift({
      id: "feed_" + Date.now(),
      time: timeStr,
      visitorName: profile.name,
      text: `🔥 Entrou de ${profile.city}-MT simulando ${randomVeh.title} c/ ${formatBRL(downPayment)} de entrada!`
    });

    state.stats.totalAccessToday = (Number(state.stats.totalAccessToday) || 148) + 1;
    state.stats.leadsCapturedToday = (Number(state.stats.leadsCapturedToday) || 34) + 1;

    persistAll();
    window.MTCarsRealtime.playSound("radar_ping");
    window.MTCarsRealtime.emit("NEW_VISITOR_SIMULATED", { visitor: newVisitor, visitorId: newVisId });

    updateDemoBarBadges();
    if (state.viewMode === "admin" && window.MTCarsAdmin) {
      window.MTCarsAdmin.renderActiveTab(newVisId);
    }

    showToast(`🔥 Novo Cliente ao Vivo no Radar: ${profile.name} (${profile.city}-MT) olhando ${randomVeh.title}!`, "emerald");
  }

  // Abre uma 2ª Aba já direto no Radar ao Vivo dos 8 Vendedores!
  function openSecondTabAdminRadar() {
    const baseUrl = window.location.href.split("?")[0].split("#")[0];
    window.open(`${baseUrl}?view=admin`, "_blank");
    showToast("🖥️ Segunda aba aberta direto no Radar ao Vivo! Coloque as duas lado a lado e mexa na Vitrine!", "emerald");
  }

  function openSellMyCarModal() {
    const modal = document.getElementById("sell-my-car-modal");
    if (modal) {
      populateCityDropdowns();
      if (state.currentStore) {
        const st = state.currentStore;
        const elStore = document.getElementById("sell-car-store");
        const elOwner = document.getElementById("sell-car-owner");
        const elPhone = document.getElementById("sell-car-phone");
        const elCity = document.getElementById("sell-car-city");
        const elBio = document.getElementById("sell-car-store-bio");
        if (elStore) elStore.value = st.name || "";
        if (elOwner) elOwner.value = st.owner || "";
        if (elPhone) elPhone.value = st.whatsapp || "";
        if (elCity && st.city) elCity.value = st.city;
        if (elBio) elBio.value = st.bio || "";
      }
      modal.classList.remove("hidden");
      modal.classList.add("flex");
    }
  }

  function closeSellMyCarModal() {
    const modal = document.getElementById("sell-my-car-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
  }

  // =========================================================================
  // PORTAL EXCLUSIVO DO LOJISTA PARCEIRO (LOGIN PRÓPRIO + PAINEL DA LOJA)
  // =========================================================================
  function openLojistaPortal() {
    loadStateFromStorage();
    if (state.currentStore) {
      if (state.currentStore.isAdminMaster) {
        renderLojistaDashboard();
        return;
      }
      const freshStore = (state.partnerStores || []).find((s) => s.id === state.currentStore.id);
      if (freshStore) {
        state.currentStore = freshStore;
        renderLojistaDashboard();
        return;
      }
    }
    openLojistaLoginModal();
  }

  function openLojistaLoginModal() {
    loadStateFromStorage();
    const modal = document.getElementById("lojista-login-modal");
    const quickGrid = document.getElementById("lojista-quick-login-grid");
    if (quickGrid) {
      const stores = state.partnerStores || [];
      quickGrid.innerHTML = stores.map((st) => `
        <button
          type="button"
          onclick="MTCarsApp.quickLoginStore('${st.id}')"
          class="p-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-500 text-left transition space-y-0.5"
        >
          <div class="text-xs font-extrabold text-white truncate">🏪 ${st.name}</div>
          <div class="text-[10px] text-amber-400 font-bold">📍 ${st.city} - MT</div>
          <div class="text-[10px] text-zinc-400 font-mono truncate">${st.loginEmail}</div>
        </button>
      `).join("");
    }
    if (modal) {
      modal.classList.remove("hidden");
      modal.classList.add("flex");
    }
  }

  function closeLojistaLoginModal() {
    const modal = document.getElementById("lojista-login-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
  }

  function submitLojistaLogin(e) {
    if (e) e.preventDefault();
    loadStateFromStorage();
    const email = (document.getElementById("lojista-login-email")?.value || "").trim().toLowerCase();
    const pass = (document.getElementById("lojista-login-pass")?.value || "").trim();

    // Acesso Admin Master do RD (entra com visão geral de todas as lojas na Área do Lojista!)
    if ((email === "admin" || email === "admin@mtcar.com" || email === "rd@mtcar.com") && pass === "mtcar2026") {
      loginAsAdminMasterStore();
      return;
    }

    const found = (state.partnerStores || []).find(
      (s) => s.loginEmail.toLowerCase() === email && String(s.password) === pass
    );

    if (!found) {
      showToast("❌ Login ou senha incorretos! Ex: loja1 / 123456 (ou Admin: admin / mtcar2026)", "amber");
      return;
    }

    state.wasAdminMasterSession = false;
    state.currentStore = found;
    localStorage.setItem(STORAGE_KEYS.CURRENT_STORE, JSON.stringify(found));
    closeLojistaLoginModal();
    renderLojistaDashboard();
    showToast(`🏪 Bem-vindo ao Painel Exclusivo da ${found.name}!`, "emerald");
  }

  function loginAsAdminMasterStore() {
    const adminStoreSession = {
      id: "admin_master_store",
      isAdminMaster: true,
      name: "Admin Master MT Car — Central de Lojistas",
      owner: "RD (Diretor Geral)",
      whatsapp: "(65) 99999-0000",
      city: "Cuiabá",
      region: "Gestão Estadual • 142 Cidades de MT",
      bio: "Conta Administrativa Master com controle total de todas as lojas credenciadas, edição de textos, fotos oficiais das lojas, veículos e agendamentos VIP.",
      loginEmail: "admin@mtcar.com",
      captadorName: "Diretoria Geral - RD"
    };
    state.wasAdminMasterSession = true;
    state.lojistaDashTab = "stores";
    state.currentStore = adminStoreSession;
    localStorage.setItem(STORAGE_KEYS.CURRENT_STORE, JSON.stringify(adminStoreSession));
    closeLojistaLoginModal();
    renderLojistaDashboard();
    showToast("👑 Bem-vindo, RD! Acesso Admin Master com todas as lojas liberado!", "emerald");
  }

  function quickLoginStore(storeId) {
    loadStateFromStorage();
    const found = (state.partnerStores || []).find((s) => s.id === storeId);
    if (!found) return;
    if (state.currentStore && state.currentStore.isAdminMaster) {
      state.wasAdminMasterSession = true;
    }
    state.currentStore = found;
    localStorage.setItem(STORAGE_KEYS.CURRENT_STORE, JSON.stringify(found));
    closeLojistaLoginModal();
    renderLojistaDashboard();
    showToast(`🏪 Visualizando o Painel Exclusivo de: ${found.name}`, "emerald");
  }

  function logoutLojista() {
    state.currentStore = null;
    state.wasAdminMasterSession = false;
    localStorage.removeItem(STORAGE_KEYS.CURRENT_STORE);
    closeLojistaDashboard();
    showToast("🔓 Você saiu do Painel da Loja.", "amber");
  }

  function closeLojistaDashboard() {
    const modal = document.getElementById("lojista-dashboard-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
  }

  function setLojistaDashTab(tab) {
    state.lojistaDashTab = tab || "stores";
    renderLojistaDashboard();
  }

  function setLojistaAdminSearch(val) {
    state.lojistaSearch = val || "";
    const gridEl = document.getElementById("lojista-admin-stores-grid");
    if (gridEl) {
      gridEl.innerHTML = buildAdminAllStoresCardsHtml();
      if (window.lucide) window.lucide.createIcons();
    }
  }

  function openNewVehicleForStore(storeId) {
    loadStateFromStorage();
    const targetStore = (state.partnerStores || []).find((s) => s.id === storeId);
    openSellMyCarModal();
    if (targetStore) {
      const elStore = document.getElementById("sell-car-store");
      const elOwner = document.getElementById("sell-car-owner");
      const elPhone = document.getElementById("sell-car-phone");
      const elCity = document.getElementById("sell-car-city");
      const elBio = document.getElementById("sell-car-store-bio");
      if (elStore) elStore.value = targetStore.name || "";
      if (elOwner) elOwner.value = targetStore.owner || "";
      if (elPhone) elPhone.value = targetStore.whatsapp || "";
      if (elCity && targetStore.city) elCity.value = targetStore.city;
      if (elBio) elBio.value = targetStore.bio || "";
    }
  }

  function buildAdminAllStoresCardsHtml() {
    const stores = Array.isArray(state.partnerStores) ? state.partnerStores : [];
    const vehicles = Array.isArray(state.vehicles) ? state.vehicles : [];
    const appointments = Array.isArray(state.appointments) ? state.appointments : [];
    const q = (state.lojistaSearch || "").trim().toLowerCase();

    const filtered = stores.filter((st) => {
      if (!q) return true;
      const hay = `${st.name} ${st.city} ${st.region} ${st.owner} ${st.loginEmail} ${st.bio}`.toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      return `
        <div class="col-span-full p-10 rounded-2xl bg-zinc-950 border border-dashed border-zinc-700 text-center space-y-2">
          <p class="text-sm font-bold text-white">Nenhuma loja parceira encontrada para "${state.lojistaSearch}".</p>
          <button type="button" onclick="MTCarsApp.setLojistaAdminSearch(''); if(document.getElementById('lojista-admin-search')) document.getElementById('lojista-admin-search').value='';"
            class="px-4 py-2 rounded-xl bg-blue-700 text-white keep-white-text font-bold text-xs">Limpar Busca</button>
        </div>
      `;
    }

    return filtered
      .map((st) => {
        const storeVehicles = vehicles.filter((v) => (v.garageName || "").toLowerCase() === (st.name || "").toLowerCase());
        const storeAppts = appointments.filter((a) => (a.garageName || "").toLowerCase() === (st.name || "").toLowerCase());
        const initials = (st.name || "MT").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
        const extraPhotosCount = Array.isArray(st.storePhotos) ? st.storePhotos.length : 0;
        const totalPhotos = (st.coverImage ? 1 : 0) + extraPhotosCount;
        const escName = (st.name || "").replace(/'/g, "\\'");

        return `
          <div class="rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 hover:border-blue-500/60 transition flex flex-col justify-between shadow-lg">
            <div>
              <!-- Banner / Fachada da Loja -->
              <div class="relative h-32 w-full overflow-hidden section-dark-band ${
                st.coverImage ? "bg-slate-950" : "bg-gradient-to-br from-[#041536] via-[#0038A8] to-[#047857]"
              }">
                ${
                  st.coverImage
                    ? `<img src="${st.coverImage}" alt="Fachada ${st.name}" class="w-full h-full object-cover cursor-pointer" onclick="MTCarsApp.openStorePhotoLightbox('${escName}', 0)" />
                       <div class="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent pointer-events-none"></div>`
                    : `<div class="absolute inset-0 opacity-20 pointer-events-none" style="background-image: radial-gradient(circle at 20% 25%, #f59e0b 0, transparent 45%), radial-gradient(circle at 85% 75%, #10b981 0, transparent 45%);"></div>
                       <div class="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
                         <span class="text-xs font-black uppercase tracking-widest text-white">Sem foto da fachada — clique em Editar</span>
                       </div>`
                }
                <div class="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2">
                  <span class="px-2.5 py-0.5 rounded-full bg-emerald-500 text-zinc-950 text-[10px] font-black uppercase shadow">
                    📍 ${st.city || "Cuiabá"} - MT
                  </span>
                  <div class="flex items-center gap-1.5">
                    ${
                      totalPhotos > 0
                        ? `<button type="button" onclick="MTCarsApp.openStorePhotoLightbox('${escName}', 0)" class="px-2 py-0.5 rounded-full bg-black/75 text-white keep-white-text text-[10px] font-bold border border-white/20">📸 ${totalPhotos}</button>`
                        : ""
                    }
                    <span class="px-2 py-0.5 rounded-full bg-black/75 text-amber-300 text-[10px] font-black border border-amber-400/30">★ ${st.rating || "4.9"}</span>
                  </div>
                </div>
              </div>

              <!-- Corpo da Loja -->
              <div class="p-4 pt-0 space-y-3">
                <div class="flex items-end gap-3 -mt-6 relative z-10">
                  ${
                    st.logoImage
                      ? `<img src="${st.logoImage}" alt="Logo ${st.name}" class="w-14 h-14 rounded-2xl object-cover border-2 border-white bg-white shadow-lg shrink-0" />`
                      : `<div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-700 to-emerald-600 border-2 border-white flex items-center justify-center text-white keep-white-text font-black text-base shadow-lg shrink-0">
                           ${initials}
                         </div>`
                  }
                  <div class="min-w-0 pb-0.5">
                    <h4 class="font-editorial text-base font-black text-white truncate">${st.name}</h4>
                    <p class="text-[11px] text-zinc-400 truncate">${st.region || st.city + " - MT"} • ${st.years || "Parceira MT Car"}</p>
                  </div>
                </div>

                <!-- Texto de Apresentação (Editável) -->
                <div class="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="text-[10px] font-black uppercase text-amber-400">📝 Texto na Vitrine e nos Carros</span>
                    <button type="button" onclick="MTCarsApp.openEditStoreModal('${st.id}')" class="text-[10px] font-extrabold text-blue-400 hover:underline">
                      Editar texto →
                    </button>
                  </div>
                  <p class="text-xs text-zinc-300 leading-relaxed line-clamp-3">${st.bio || "Sem descrição cadastrada."}</p>
                </div>

                <!-- Dados e Credenciais -->
                <div class="grid grid-cols-2 gap-2 text-[11px]">
                  <div class="p-2.5 rounded-xl bg-blue-950/35 border border-blue-500/30">
                    <span class="text-[10px] font-bold text-amber-400 block">🔑 Login & Senha</span>
                    <div class="font-mono text-white truncate font-bold">${st.loginEmail}</div>
                    <div class="font-mono text-emerald-400 font-black">Senha: ${st.password}</div>
                  </div>
                  <div class="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800">
                    <span class="text-[10px] font-bold text-zinc-400 block">👤 Responsável</span>
                    <div class="text-white font-bold truncate">${st.owner}</div>
                    <div class="font-mono text-emerald-400 truncate">${st.whatsapp}</div>
                  </div>
                </div>

                <!-- Resumo de Estoque & Visitas -->
                <div class="flex items-center justify-between gap-2 text-[11px] px-1">
                  <span class="font-bold text-blue-400">🚗 ${storeVehicles.length} ${storeVehicles.length === 1 ? "veículo" : "veículos"}</span>
                  <span class="font-bold text-amber-400">📅 ${storeAppts.length} visitas VIP</span>
                  <span class="font-bold text-emerald-400">🖼️ ${totalPhotos} fotos loja</span>
                </div>
              </div>
            </div>

            <!-- Ações Executivas 1 Clique -->
            <div class="p-3.5 pt-2.5 border-t border-zinc-800 space-y-2">
              <button
                type="button"
                onclick="MTCarsApp.openEditStoreModal('${st.id}')"
                class="w-full py-2.5 px-3 rounded-xl btn-premium-gold font-black text-xs shadow transition flex items-center justify-center gap-1.5"
              >
                <span>✏️ Editar Textos, Dados & Fotos da Loja</span>
              </button>
              <div class="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onclick="MTCarsApp.openNewVehicleForStore('${st.id}')"
                  class="py-2 px-2 rounded-xl bg-blue-700 hover:bg-blue-600 text-white keep-white-text font-bold text-[11px] transition text-center"
                >
                  ➕ Carro
                </button>
                <button
                  type="button"
                  onclick="MTCarsAdmin.sendStoreCredentialsWhatsApp('${st.id}')"
                  class="py-2 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white keep-white-text font-bold text-[11px] transition text-center"
                >
                  📲 Whats
                </button>
                <button
                  type="button"
                  onclick="MTCarsApp.quickLoginStore('${st.id}')"
                  class="py-2 px-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white font-bold text-[11px] transition text-center"
                >
                  👁️ Entrar
                </button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderLojistaDashboard() {
    loadStateFromStorage();
    const st = state.currentStore;
    if (!st) return;

    // Atualiza referência da loja individual caso tenha sido editada
    if (!st.isAdminMaster) {
      const fresh = (state.partnerStores || []).find((s) => s.id === st.id);
      if (fresh) {
        state.currentStore = fresh;
      }
    }
    const activeStore = state.currentStore;

    const modal = document.getElementById("lojista-dashboard-modal");
    const content = document.getElementById("lojista-dashboard-content");
    if (!modal || !content) return;

    const allStores = Array.isArray(state.partnerStores) ? state.partnerStores : [];
    const myVehicles = activeStore.isAdminMaster
      ? (state.vehicles || [])
      : (state.vehicles || []).filter(
          (v) => (v.garageName || "").toLowerCase() === (activeStore.name || "").toLowerCase()
        );
    const myAppointments = activeStore.isAdminMaster
      ? (state.appointments || [])
      : (state.appointments || []).filter(
          (a) => (a.garageName || "").toLowerCase() === (activeStore.name || "").toLowerCase()
        );

    // =====================================================================
    // MODO 1: VISÃO EXECUTIVA ADMIN MASTER (RD VÊ E EDITA TODAS AS LOJAS!)
    // =====================================================================
    if (activeStore.isAdminMaster) {
      const activeTab = state.lojistaDashTab || "stores";

      content.innerHTML = `
        <div class="space-y-5">
          <!-- Hero Executivo Admin Master -->
          <div class="section-dark-band rounded-2xl p-5 sm:p-6 bg-gradient-to-br from-[#041536] via-[#0038A8] to-[#047857] border border-white/15 shadow-2xl space-y-4">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div class="flex items-center gap-3.5">
                <div class="w-14 h-14 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center text-2xl font-black shadow-xl shrink-0">
                  👑
                </div>
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                      ADMIN MASTER • GESTÃO TOTAL
                    </span>
                    <span class="text-xs font-mono text-blue-100">${activeStore.loginEmail}</span>
                  </div>
                  <h3 class="font-editorial text-xl sm:text-2xl font-black text-white mt-0.5">
                    Central Executiva de Lojistas — MT Car
                  </h3>
                  <p class="text-xs text-blue-100 mt-0.5">
                    RD, aqui você visualiza <strong>todas as lojas parceiras ao mesmo tempo</strong>, edita textos de apresentação, sobe fotos da fachada/logo/pátio e gerencia o estoque geral.
                  </p>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onclick="MTCarsAdmin.openNewStoreModal()"
                  class="btn-premium-gold px-4 py-2.5 rounded-xl font-black text-xs shadow-lg transition"
                >
                  🏪 + Nova Loja Parceira
                </button>
                <button
                  type="button"
                  onclick="MTCarsApp.openSellMyCarModal()"
                  class="px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow transition"
                >
                  ➕ Novo Veículo
                </button>
                <button
                  type="button"
                  onclick="MTCarsApp.closeLojistaDashboard(); MTCarsApp.switchViewMode('admin');"
                  class="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white keep-white-text font-bold text-xs transition"
                >
                  ⚡ Painel Diretoria
                </button>
                <button
                  type="button"
                  onclick="MTCarsApp.logoutLojista()"
                  class="px-3 py-2.5 rounded-xl bg-black/30 hover:bg-black/50 border border-white/20 text-white keep-white-text font-bold text-xs transition"
                >
                  🚪 Sair
                </button>
                <button
                  type="button"
                  onclick="MTCarsApp.closeLojistaDashboard()"
                  class="px-3 py-2.5 rounded-xl bg-black/30 hover:bg-black/50 border border-white/20 text-white keep-white-text font-bold text-xs transition"
                >
                  ✕
                </button>
              </div>
            </div>

            <!-- KPIs Gerais da Rede -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div class="p-3.5 rounded-xl bg-black/25 border border-white/15 backdrop-blur-sm">
                <span class="text-[10px] font-bold uppercase text-blue-100 block">🏪 Lojas Parceiras Credenciadas</span>
                <strong class="font-editorial text-2xl font-black text-white">${allStores.length} lojas em MT</strong>
              </div>
              <div class="p-3.5 rounded-xl bg-black/25 border border-white/15 backdrop-blur-sm">
                <span class="text-[10px] font-bold uppercase text-emerald-200 block">🚗 Estoque Total na Rede</span>
                <strong class="font-editorial text-2xl font-black text-white">${myVehicles.length} veículos</strong>
              </div>
              <div class="p-3.5 rounded-xl bg-black/25 border border-white/15 backdrop-blur-sm">
                <span class="text-[10px] font-bold uppercase text-amber-200 block">📅 Visitas VIP Agendadas</span>
                <strong class="font-editorial text-2xl font-black text-amber-300">${myAppointments.length} agendamentos</strong>
              </div>
            </div>
          </div>

          <!-- Abas da Central Executiva -->
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onclick="MTCarsApp.setLojistaDashTab('stores')"
                class="px-4 py-2 rounded-xl text-xs font-black transition ${
                  activeTab === "stores"
                    ? "bg-blue-700 text-white keep-white-text shadow-lg"
                    : "bg-zinc-900 text-zinc-300 border border-zinc-800 hover:border-blue-500"
                }"
              >
                🏪 Todas as Lojas Parceiras (${allStores.length})
              </button>
              <button
                type="button"
                onclick="MTCarsApp.setLojistaDashTab('vehicles')"
                class="px-4 py-2 rounded-xl text-xs font-black transition ${
                  activeTab === "vehicles"
                    ? "bg-blue-700 text-white keep-white-text shadow-lg"
                    : "bg-zinc-900 text-zinc-300 border border-zinc-800 hover:border-blue-500"
                }"
              >
                🚗 Estoque Geral da Rede (${myVehicles.length})
              </button>
              <button
                type="button"
                onclick="MTCarsApp.setLojistaDashTab('appointments')"
                class="px-4 py-2 rounded-xl text-xs font-black transition ${
                  activeTab === "appointments"
                    ? "bg-blue-700 text-white keep-white-text shadow-lg"
                    : "bg-zinc-900 text-zinc-300 border border-zinc-800 hover:border-blue-500"
                }"
              >
                📅 Visitas VIP (${myAppointments.length})
              </button>
            </div>

            ${
              activeTab === "stores"
                ? `<div class="w-full sm:w-72">
                     <input
                       id="lojista-admin-search"
                       type="text"
                       value="${(state.lojistaSearch || "").replace(/"/g, "&quot;")}"
                       oninput="MTCarsApp.setLojistaAdminSearch(this.value)"
                       placeholder="🔍 Buscar loja, cidade ou dono..."
                       class="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2 text-xs text-white focus:border-blue-500 outline-none"
                     />
                   </div>`
                : ""
            }
          </div>

          <!-- Conteúdo da Aba Selecionada -->
          ${
            activeTab === "stores"
              ? `<div id="lojista-admin-stores-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                   ${buildAdminAllStoresCardsHtml()}
                 </div>`
              : activeTab === "vehicles"
              ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                   ${myVehicles
                     .map(
                       (v) => `
                       <div class="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center gap-3.5">
                         <img src="${v.image}" class="w-28 h-20 rounded-xl object-cover border border-zinc-700 shrink-0" alt="${v.title}" />
                         <div class="min-w-0 flex-1 space-y-1">
                           <div class="flex flex-wrap items-center gap-1.5">
                             <span class="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-black">🏪 ${v.garageName}</span>
                             <span class="text-[10px] font-mono text-zinc-400">${v.ref}</span>
                             <span class="px-2 py-0.5 rounded text-[10px] font-black ${
                               v.status === "Vendido"
                                 ? "bg-emerald-500 text-zinc-950"
                                 : "bg-blue-700 text-white keep-white-text"
                             }">${v.status}</span>
                           </div>
                           <div class="text-sm font-extrabold text-white truncate">${v.title} (${v.year})</div>
                           <div class="text-xs font-black text-emerald-400">${formatBRL(v.priceSale)} • 📍 ${v.city} - MT</div>
                           <div class="flex flex-wrap items-center gap-1.5 pt-1">
                             <button type="button" onclick="MTCarsApp.lojistaToggleVehicleStatus('${v.id}')"
                               class="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-200 transition">
                               ${v.status === "Vendido" ? "🔄 Reativar" : "✅ Marcar Vendido"}
                             </button>
                             <button type="button" onclick="MTCarsApp.closeLojistaDashboard(); MTCarsApp.openVehicleDetail('${v.id}');"
                               class="px-2.5 py-1 rounded-lg bg-blue-700 hover:bg-blue-600 text-white keep-white-text text-[11px] font-bold transition">
                               👁️ Ver Ficha
                             </button>
                           </div>
                         </div>
                       </div>
                     `
                     )
                     .join("")}
                 </div>`
              : `<div class="space-y-3">
                   ${
                     myAppointments.length === 0
                       ? `<div class="p-8 rounded-2xl bg-zinc-950 border border-dashed border-zinc-700 text-center text-xs text-zinc-400">
                            Nenhum agendamento VIP registrado ainda. Assim que um cliente agendar visita em qualquer loja parceira, aparecerá aqui com Protocolo #AG-XXXX.
                          </div>`
                       : `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            ${myAppointments
                              .map(
                                (ag) => `
                                <div class="p-4 rounded-2xl bg-zinc-950 border border-amber-500/40 text-xs space-y-1.5">
                                  <div class="flex items-center justify-between gap-2">
                                    <span class="font-mono font-black text-amber-400">${ag.protocol}</span>
                                    <span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-black">${ag.status}</span>
                                  </div>
                                  <div class="text-blue-400 font-black">🏪 ${ag.garageName} (${ag.garageCity || "MT"})</div>
                                  <div class="font-extrabold text-white">👤 ${ag.clientName} • ${ag.clientPhone}</div>
                                  <div class="text-zinc-300 font-semibold">🚘 ${ag.vehicleTitle}</div>
                                  <div class="text-zinc-400">🗓️ ${ag.date} • ${ag.period} • <strong>${ag.paymentIntent}</strong></div>
                                </div>
                              `
                              )
                              .join("")}
                          </div>`
                   }
                 </div>`
          }
        </div>
      `;

      modal.classList.remove("hidden");
      modal.classList.add("flex");
      if (window.lucide) window.lucide.createIcons();
      return;
    }

    // =====================================================================
    // MODO 2: PAINEL PREMIUM DE UMA LOJA PARCEIRA INDIVIDUAL
    // =====================================================================
    const initials = (activeStore.name || "MT").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    const storeImgs = [
      ...(activeStore.coverImage ? [activeStore.coverImage] : []),
      ...(Array.isArray(activeStore.storePhotos) ? activeStore.storePhotos : [])
    ];
    const escActiveName = (activeStore.name || "").replace(/'/g, "\\'");

    content.innerHTML = `
      <div class="space-y-5">
        ${
          state.wasAdminMasterSession
            ? `<div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/50">
                 <span class="text-xs font-extrabold text-amber-400">
                   👑 Modo Admin Master: você está visualizando a área exclusiva da loja <strong>${activeStore.name}</strong>.
                 </span>
                 <button type="button" onclick="MTCarsApp.loginAsAdminMasterStore()"
                   class="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs shadow transition">
                   ← Voltar p/ Todas as Lojas (Admin Master)
                 </button>
               </div>`
            : ""
        }

        <!-- Hero Visual da Loja Logada (Com Fachada & Logo) -->
        <div class="relative rounded-2xl overflow-hidden section-dark-band border border-white/15 shadow-2xl ${
          activeStore.coverImage ? "bg-slate-950" : "bg-gradient-to-br from-[#041536] via-[#0038A8] to-[#047857]"
        }">
          ${
            activeStore.coverImage
              ? `<img src="${activeStore.coverImage}" alt="Fachada ${activeStore.name}" class="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none" />
                 <div class="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/80 to-slate-950/60 pointer-events-none"></div>`
              : ""
          }
          <div class="relative z-10 p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div class="flex items-center gap-3.5">
                ${
                  activeStore.logoImage
                    ? `<img src="${activeStore.logoImage}" alt="Logo ${activeStore.name}" class="w-16 h-16 rounded-2xl object-cover border-2 border-white bg-white shadow-xl shrink-0" />`
                    : `<div class="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-500 border-2 border-white/80 flex items-center justify-center text-white keep-white-text text-xl font-black shadow-xl shrink-0">
                         ${initials}
                       </div>`
                }
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black uppercase">
                      ✔ Loja Parceira Verificada MT Car
                    </span>
                    <span class="text-xs font-mono text-blue-100">${activeStore.loginEmail}</span>
                  </div>
                  <h3 class="font-editorial text-xl sm:text-2xl font-black text-white mt-0.5">${activeStore.name}</h3>
                  <p class="text-xs text-blue-100">
                    📍 ${activeStore.region || activeStore.city + " - MT"} • ⭐ ${activeStore.rating || "4.9"} • ${activeStore.years || "Parceira MT"} • 👤 ${activeStore.owner}
                  </p>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onclick="MTCarsApp.openEditStoreModal('${activeStore.id}')"
                  class="btn-premium-gold px-4 py-2.5 rounded-xl font-black text-xs shadow-lg transition"
                >
                  ✏️ Editar Textos & Fotos da Loja
                </button>
                <button
                  type="button"
                  onclick="MTCarsApp.openSellMyCarModal()"
                  class="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow transition"
                >
                  ➕ Anunciar Veículo
                </button>
                <button
                  type="button"
                  onclick="MTCarsApp.logoutLojista()"
                  class="px-3 py-2.5 rounded-xl bg-black/35 hover:bg-black/55 border border-white/20 text-xs font-bold text-white keep-white-text transition"
                >
                  🚪 Sair
                </button>
                <button
                  type="button"
                  onclick="MTCarsApp.closeLojistaDashboard()"
                  class="px-3 py-2.5 rounded-xl bg-black/35 hover:bg-black/55 border border-white/20 text-xs font-bold text-white keep-white-text transition"
                >
                  ✕
                </button>
              </div>
            </div>

            <!-- KPIs Exclusivos da Loja -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="p-3.5 rounded-xl bg-black/30 border border-white/15 backdrop-blur-sm">
                <span class="text-[10px] font-bold uppercase text-blue-100 block">🚗 Meus Veículos na Vitrine</span>
                <strong class="font-editorial text-2xl font-black text-white">${myVehicles.length} veículo(s)</strong>
              </div>
              <div class="p-3.5 rounded-xl bg-black/30 border border-white/15 backdrop-blur-sm">
                <span class="text-[10px] font-bold uppercase text-amber-200 block">📅 Visitas VIP Agendadas</span>
                <strong class="font-editorial text-2xl font-black text-amber-300">${myAppointments.length} cliente(s)</strong>
              </div>
              <div class="p-3.5 rounded-xl bg-black/30 border border-white/15 backdrop-blur-sm">
                <span class="text-[10px] font-bold uppercase text-emerald-200 block">👤 Cooperado Responsável</span>
                <strong class="text-sm font-black text-white block mt-1">${activeStore.captadorName || "Equipe MT Car"}</strong>
              </div>
            </div>
          </div>
        </div>

        <!-- Bloco Apresentação & Galeria de Fotos da Loja -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="lg:col-span-7 p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-black uppercase text-amber-400">📝 Texto de Apresentação da Sua Loja na Vitrine</span>
              <button type="button" onclick="MTCarsApp.openEditStoreModal('${activeStore.id}')"
                class="text-xs font-extrabold text-blue-400 hover:underline">✏️ Editar texto completo</button>
            </div>
            <p class="text-xs sm:text-sm text-zinc-300 leading-relaxed">${activeStore.bio || "Nenhum texto de apresentação cadastrado ainda."}</p>
          </div>

          <div class="lg:col-span-5 p-4 rounded-2xl bg-zinc-950 border border-emerald-500/35 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-black uppercase text-emerald-400">📸 Fotos da Loja (${storeImgs.length})</span>
              <button type="button" onclick="MTCarsApp.openEditStoreModal('${activeStore.id}')"
                class="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-[11px] transition">
                + Subir Fotos
              </button>
            </div>
            ${
              storeImgs.length > 0
                ? `<div class="flex gap-2 overflow-x-auto pb-1">
                     ${storeImgs
                       .map(
                         (imgUrl, idx) => `
                         <button type="button" onclick="MTCarsApp.openStorePhotoLightbox('${escActiveName}', ${idx})"
                           class="w-20 h-14 rounded-xl overflow-hidden border border-zinc-700 hover:border-amber-400 shrink-0 transition">
                           <img src="${imgUrl}" class="w-full h-full object-cover" alt="Foto loja ${idx + 1}" />
                         </button>
                       `
                       )
                       .join("")}
                   </div>`
                : `<p class="text-xs text-zinc-400">Adicione a foto da fachada, a logo e fotos do pátio para gerar ainda mais confiança na Vitrine MT Car!</p>`
            }
          </div>
        </div>

        <!-- Bloco 1: Visitas Agendadas pela MT Car na Minha Loja -->
        <div class="p-4 rounded-2xl bg-zinc-950 border border-amber-500/40 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 class="text-sm font-black text-amber-400">📅 Clientes Agendados pela MT Car para Visitar Sua Loja</h4>
            <span class="text-[11px] text-zinc-400">Negociação e fechamento direto com sua equipe</span>
          </div>
          ${
            myAppointments.length === 0
              ? `<p class="text-xs text-zinc-400">Nenhum agendamento registrado ainda para sua loja. Assim que nossos cooperados agendarem um comprador, ele aparecerá aqui com Protocolo VIP!</p>`
              : `<div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  ${myAppointments.map((ag) => `
                    <div class="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs space-y-1">
                      <div class="flex items-center justify-between">
                        <span class="font-mono font-black text-amber-400">${ag.protocol}</span>
                        <span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">${ag.status}</span>
                      </div>
                      <div class="font-extrabold text-white">👤 ${ag.clientName} (${ag.clientPhone})</div>
                      <div class="text-blue-400 font-bold">🚘 ${ag.vehicleTitle}</div>
                      <div class="text-zinc-300">🗓️ ${ag.date} • ${ag.period} • <strong>${ag.paymentIntent}</strong></div>
                    </div>
                  `).join("")}
                </div>`
          }
        </div>

        <!-- Bloco 2: Meus Veículos Anunciados -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <h4 class="text-sm font-black text-white">🚗 Estoque Anunciado de ${activeStore.name}</h4>
            <span class="text-[11px] text-zinc-400">Apenas os carros da sua loja aparecem aqui</span>
          </div>
          ${
            myVehicles.length === 0
              ? `<div class="p-6 rounded-2xl bg-zinc-950 border border-dashed border-zinc-700 text-center space-y-2">
                   <p class="text-xs text-zinc-400">Sua loja ainda não tem carros cadastrados.</p>
                   <button type="button" onclick="MTCarsApp.openSellMyCarModal()" class="px-4 py-2 rounded-xl bg-amber-500 text-zinc-950 font-black text-xs">➕ Cadastrar Primeiro Veículo</button>
                 </div>`
              : `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  ${myVehicles.map((v) => `
                    <div class="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center gap-3">
                      <img src="${v.image}" class="w-24 h-20 rounded-xl object-cover border border-zinc-700 shrink-0" alt="${v.title}" />
                      <div class="min-w-0 flex-1 space-y-1">
                        <div class="flex items-center gap-1.5">
                          <span class="text-[10px] font-mono text-zinc-400">${v.ref}</span>
                          <span class="px-2 py-0.5 rounded text-[10px] font-black ${
                            v.photoStatus === "pending_photos"
                              ? "bg-amber-500 text-zinc-950"
                              : v.status === "Vendido"
                              ? "bg-emerald-500 text-zinc-950"
                              : "bg-blue-700 text-white keep-white-text"
                          }">
                            ${v.photoStatus === "pending_photos" ? "📸 Aguardando Fotos Cooperado" : v.status}
                          </span>
                        </div>
                        <div class="text-xs font-extrabold text-white truncate">${v.title} (${v.year})</div>
                        <div class="text-xs font-black text-emerald-400">${formatBRL(v.priceSale)}</div>
                        <div class="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onclick="MTCarsApp.lojistaToggleVehicleStatus('${v.id}')"
                            class="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-200 transition"
                          >
                            ${v.status === "Vendido" ? "🔄 Reativar na Vitrine" : "✅ Marcar Vendido"}
                          </button>
                        </div>
                      </div>
                    </div>
                  `).join("")}
                </div>`
          }
        </div>
      </div>
    `;

    modal.classList.remove("hidden");
    modal.classList.add("flex");
    if (window.lucide) window.lucide.createIcons();
  }

  // =========================================================================
  // MODAL DE EDIÇÃO COMPLETA DE LOJA PARCEIRA (TEXTOS, CREDENCIAIS E FOTOS)
  // =========================================================================
  function openEditStoreModal(storeId) {
    loadStateFromStorage();
    const store = (state.partnerStores || []).find((s) => s.id === storeId);
    if (!store) {
      showToast("⚠️ Loja não encontrada para edição.", "amber");
      return;
    }

    const citySel = document.getElementById("edit-store-city");
    if (citySel && state.cities?.length) {
      citySel.innerHTML = state.cities.map((c) => `<option value="${c}">${c} - MT</option>`).join("");
    }

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val ?? "";
    };

    setVal("edit-store-id", store.id);
    setVal("edit-store-name", store.name || "");
    setVal("edit-store-owner", store.owner || "");
    setVal("edit-store-phone", store.whatsapp || "");
    setVal("edit-store-city", store.city || "Cuiabá");
    setVal("edit-store-years", store.years || "Parceira Verificada MT Car");
    setVal("edit-store-region", store.region || `${store.city || "Cuiabá"} - MT`);
    setVal("edit-store-rating", store.rating || "4.9");
    setVal("edit-store-bio", store.bio || "");
    setVal("edit-store-email", store.loginEmail || "");
    setVal("edit-store-password", store.password || "MT2026");

    const titleEl = document.getElementById("edit-store-modal-title");
    if (titleEl) titleEl.textContent = `✏️ Editando: ${store.name}`;

    ["edit-store-cover-file", "edit-store-logo-file", "edit-store-gallery-files"].forEach((id) => {
      const inp = document.getElementById(id);
      if (inp) inp.value = "";
    });

    state.editingStoreMedia = {
      coverImage: store.coverImage || "",
      logoImage: store.logoImage || "",
      storePhotos: Array.isArray(store.storePhotos) ? [...store.storePhotos] : []
    };
    renderEditStoreMediaPreviews();

    const modal = document.getElementById("edit-store-modal");
    if (modal) {
      modal.classList.remove("hidden");
      modal.classList.add("flex");
    }
  }

  function closeEditStoreModal() {
    const modal = document.getElementById("edit-store-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
  }

  function renderEditStoreMediaPreviews() {
    const media = state.editingStoreMedia || { coverImage: "", logoImage: "", storePhotos: [] };

    const coverPrev = document.getElementById("edit-store-cover-preview");
    if (coverPrev) {
      coverPrev.innerHTML = media.coverImage
        ? `<div class="relative w-full h-full">
             <img src="${media.coverImage}" class="w-full h-full object-cover" alt="Fachada" />
             <button type="button" onclick="MTCarsApp.removeEditStoreMedia('cover')"
               class="absolute top-1 right-1 px-2 py-0.5 rounded bg-black/80 text-white keep-white-text text-[10px] font-black">✕ Remover</button>
           </div>`
        : `<span class="text-[11px] text-zinc-500">Sem foto de fachada</span>`;
    }

    const logoPrev = document.getElementById("edit-store-logo-preview");
    if (logoPrev) {
      logoPrev.innerHTML = media.logoImage
        ? `<div class="relative w-full h-full flex items-center justify-center p-1 bg-zinc-900">
             <img src="${media.logoImage}" class="max-h-full max-w-full object-contain rounded-lg" alt="Logo" />
             <button type="button" onclick="MTCarsApp.removeEditStoreMedia('logo')"
               class="absolute top-1 right-1 px-2 py-0.5 rounded bg-black/80 text-white keep-white-text text-[10px] font-black">✕</button>
           </div>`
        : `<span class="text-[11px] text-zinc-500">Sem logo enviada</span>`;
    }

    const galPrev = document.getElementById("edit-store-gallery-preview");
    if (galPrev) {
      if (!media.storePhotos.length) {
        galPrev.innerHTML = `<span class="col-span-full text-[11px] text-zinc-500">Nenhuma foto extra do pátio/showroom adicionada ainda.</span>`;
      } else {
        galPrev.innerHTML = media.storePhotos
          .map(
            (url, idx) => `
            <div class="relative h-16 rounded-xl overflow-hidden border border-zinc-700 bg-zinc-950">
              <img src="${url}" class="w-full h-full object-cover" alt="Pátio ${idx + 1}" />
              <button type="button" onclick="MTCarsApp.removeEditStoreMedia('gallery', ${idx})"
                class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/80 text-white keep-white-text text-[10px] font-black flex items-center justify-center">✕</button>
            </div>
          `
          )
          .join("");
      }
    }
  }

  function removeEditStoreMedia(fieldType, index) {
    if (!state.editingStoreMedia) return;
    if (fieldType === "cover") state.editingStoreMedia.coverImage = "";
    if (fieldType === "logo") state.editingStoreMedia.logoImage = "";
    if (fieldType === "gallery" && typeof index === "number") {
      state.editingStoreMedia.storePhotos.splice(index, 1);
    }
    renderEditStoreMediaPreviews();
  }

  async function handleStoreImageUpload(inputEl, fieldType) {
    const files = Array.from(inputEl?.files || []);
    if (!files.length) return;

    if (!state.editingStoreMedia) {
      state.editingStoreMedia = { coverImage: "", logoImage: "", storePhotos: [] };
    }

    try {
      if (fieldType === "cover") {
        const dataUrl = await compressImageFileToDataUrl(files[0], 1100, 0.8);
        state.editingStoreMedia.coverImage = dataUrl;
        showToast("📸 Foto da fachada carregada! Clique em Salvar para publicar.", "emerald");
      } else if (fieldType === "logo") {
        const dataUrl = await compressImageFileToDataUrl(files[0], 480, 0.85);
        state.editingStoreMedia.logoImage = dataUrl;
        showToast("🏷️ Logo da loja carregada! Clique em Salvar para publicar.", "emerald");
      } else if (fieldType === "gallery") {
        const remainingSlots = Math.max(0, 6 - state.editingStoreMedia.storePhotos.length);
        const batch = files.slice(0, remainingSlots || 6);
        if (remainingSlots === 0) state.editingStoreMedia.storePhotos = [];
        for (const f of batch) {
          const dataUrl = await compressImageFileToDataUrl(f, 960, 0.78);
          state.editingStoreMedia.storePhotos.push(dataUrl);
        }
        state.editingStoreMedia.storePhotos = state.editingStoreMedia.storePhotos.slice(0, 6);
        showToast(`🖼️ ${batch.length} foto(s) do pátio adicionadas! Clique em Salvar.`, "emerald");
      }
      renderEditStoreMediaPreviews();
    } catch (err) {
      showToast("⚠️ Erro ao processar imagem. Tente outra foto JPG/PNG.", "amber");
    }
  }

  function submitEditStoreForm(e) {
    if (e) e.preventDefault();
    loadStateFromStorage();

    const storeId = (document.getElementById("edit-store-id")?.value || "").trim();
    const store = (state.partnerStores || []).find((s) => s.id === storeId);
    if (!store) {
      showToast("⚠️ Não foi possível localizar esta loja.", "amber");
      return;
    }

    const oldName = (store.name || "").trim().toLowerCase();
    const newName = (document.getElementById("edit-store-name")?.value || "").trim() || store.name;
    const newOwner = (document.getElementById("edit-store-owner")?.value || "").trim() || store.owner;
    const newPhone = (document.getElementById("edit-store-phone")?.value || "").trim() || store.whatsapp;
    const newCity = document.getElementById("edit-store-city")?.value || store.city || "Cuiabá";
    const newYears = (document.getElementById("edit-store-years")?.value || "").trim() || store.years || "Parceira Verificada MT Car";
    const newRegion = (document.getElementById("edit-store-region")?.value || "").trim() || `${newCity} - MT`;
    const newRating = (document.getElementById("edit-store-rating")?.value || "").trim() || "4.9";
    const newBio = (document.getElementById("edit-store-bio")?.value || "").trim() || store.bio;
    const newEmail = (document.getElementById("edit-store-email")?.value || "").trim() || store.loginEmail;
    const newPass = (document.getElementById("edit-store-password")?.value || "").trim() || store.password;

    store.name = newName;
    store.owner = newOwner;
    store.whatsapp = newPhone;
    store.city = newCity;
    store.years = newYears;
    store.region = newRegion;
    store.rating = newRating;
    store.bio = newBio;
    store.loginEmail = newEmail;
    store.password = newPass;
    store.coverImage = state.editingStoreMedia?.coverImage || "";
    store.logoImage = state.editingStoreMedia?.logoImage || "";
    store.storePhotos = Array.isArray(state.editingStoreMedia?.storePhotos) ? [...state.editingStoreMedia.storePhotos] : [];

    // Sincroniza nome, texto, responsável e WhatsApp nos veículos desta loja
    (state.vehicles || []).forEach((v) => {
      const vGarage = (v.garageName || "").trim().toLowerCase();
      if (vGarage === oldName || vGarage === newName.toLowerCase()) {
        v.garageName = newName;
        v.garageOwner = newOwner;
        v.garageWhatsapp = newPhone;
        v.garageBio = newBio;
      }
    });

    if (state.currentStore && state.currentStore.id === store.id) {
      state.currentStore = { ...store };
      localStorage.setItem(STORAGE_KEYS.CURRENT_STORE, JSON.stringify(state.currentStore));
    }

    persistAll();
    closeEditStoreModal();
    renderPublicVitrine();
    renderPublicPartnerStores();

    const lojistaModal = document.getElementById("lojista-dashboard-modal");
    if (lojistaModal && !lojistaModal.classList.contains("hidden")) {
      renderLojistaDashboard();
    }
    if (window.MTCarsAdmin && state.viewMode === "admin") {
      window.MTCarsAdmin.renderStoresTab();
    }

    showToast(`✅ Loja "${newName}" atualizada com sucesso (textos, dados e fotos publicados na Vitrine)!`, "emerald");
  }

  function openStorePhotoLightbox(storeName, startIndex = 0) {
    loadStateFromStorage();
    const target = (state.partnerStores || []).find(
      (s) => (s.name || "").trim().toLowerCase() === (storeName || "").trim().toLowerCase()
    );
    if (!target) return;
    const imgs = [
      ...(target.coverImage ? [target.coverImage] : []),
      ...(Array.isArray(target.storePhotos) ? target.storePhotos : [])
    ];
    if (!imgs.length) return;

    lightboxState = {
      vehicleId: null,
      title: `🏪 ${target.name} • 📍 ${target.region || target.city + " - MT"}`,
      images: imgs,
      currentIndex: Math.max(0, Math.min(startIndex, imgs.length - 1)),
      zoomed: false
    };

    const modal = document.getElementById("fullscreen-lightbox-modal");
    if (!modal) return;
    renderLightboxSlide();
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }

  function lojistaToggleVehicleStatus(vehicleId) {
    loadStateFromStorage();
    const v = state.vehicles.find((item) => item.id === vehicleId);
    if (!v) return;
    v.status = v.status === "Vendido" ? "Disponível" : "Vendido";
    persistAll();
    renderPublicVitrine();
    renderLojistaDashboard();
    showToast(`✅ Status do ${v.title} atualizado para: ${v.status}`, "emerald");
  }

  function lojistaSaveStoreBio(e) {
    if (e) e.preventDefault();
    loadStateFromStorage();
    if (!state.currentStore) return;
    const newBio = (document.getElementById("lojista-edit-bio")?.value || "").trim();
    const storeRecord = state.partnerStores.find((s) => s.id === state.currentStore.id);
    if (storeRecord) {
      storeRecord.bio = newBio;
      state.currentStore = storeRecord;
      localStorage.setItem(STORAGE_KEYS.CURRENT_STORE, JSON.stringify(storeRecord));
    }
    state.vehicles.forEach((v) => {
      if ((v.garageName || "").toLowerCase() === state.currentStore.name.toLowerCase()) {
        v.garageBio = newBio;
      }
    });
    persistAll();
    renderPublicVitrine();
    showToast("✅ Apresentação da sua loja atualizada em todos os seus veículos!", "emerald");
  }

  function submitSellMyCarForm(e) {
    if (e) e.preventDefault();
    const storeName = document.getElementById("sell-car-store")?.value.trim() || "Loja Parceira MT";
    const storeBio = document.getElementById("sell-car-store-bio")?.value.trim() || "";
    const owner = document.getElementById("sell-car-owner")?.value.trim();
    const phone = document.getElementById("sell-car-phone")?.value.trim();
    const city = document.getElementById("sell-car-city")?.value || "Cuiabá";
    const category = document.getElementById("sell-car-category")?.value || "Camionetes";
    const model = document.getElementById("sell-car-model")?.value.trim();
    const year = Number(document.getElementById("sell-car-year")?.value) || 2023;
    const priceRepasse = Number(document.getElementById("sell-car-price")?.value) || 120000;
    const photoUrl = document.getElementById("sell-car-photo")?.value.trim() || "";
    const uploadedPhotos = Array.isArray(state.uploadedLojistaPhotos) ? state.uploadedLojistaPhotos : [];
    const allPhotos = uploadedPhotos.length > 0 ? uploadedPhotos : (photoUrl ? [photoUrl] : []);
    const waitCooperadoPhotos = document.getElementById("sell-car-wait-photos")?.checked && allPhotos.length === 0;

    if (!owner || !phone || !model) {
      showToast("⚠️ Preencha o nome do lojista/responsável, WhatsApp e o modelo do veículo.", "amber");
      return;
    }

    const priceSale = Math.round((priceRepasse * 1.06) / 100) * 100;
    const priceFipe = Math.round((priceSale * 1.035) / 100) * 100;
    const newRef = "#MT-" + Math.floor(200 + Math.random() * 799);

    const defaultImg = category === "Motos"
      ? "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1000&q=85"
      : "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1000&q=85";

    const newVeh = {
      id: "veh_" + Date.now(),
      ref: newRef,
      brand: model.split(" ")[0] || "Veículo",
      model: model,
      title: `${model}`,
      year,
      km: 25000,
      transmission: category === "Motos" ? "Manual" : "Automático",
      fuel: "Flex",
      category,
      city,
      uf: "MT",
      priceSale,
      priceFipe,
      priceRepasse,
      garageName: storeName,
      garageOwner: owner,
      garageWhatsapp: phone,
      garageBio: storeBio || `Loja parceira verificada MT Car em ${city} - MT. Negociação, financiamento e alienação diretamente com o lojista.`,
      captadorId: waitCooperadoPhotos ? null : "seller_1",
      captadorName: waitCooperadoPhotos ? "📸 Aberto p/ Cooperado Fotografar na Loja" : `Lojista Parceiro (${allPhotos.length} fotos)`,
      photoStatus: waitCooperadoPhotos ? "pending_photos" : "complete",
      status: waitCooperadoPhotos ? "Aguardando Fotos" : "Disponível",
      highlightTag: waitCooperadoPhotos ? "📸 Sem Fotos (Aberto p/ Cooperados)" : "⭐ Recém Cadastrado MT",
      color: "Branco",
      plateEnd: "Vistoriado MT Car",
      description: waitCooperadoPhotos
        ? `Cadastrado pelo lojista ${storeName} (${city}-MT) sem fotos. Aberto no painel para qualquer Cooperado ir até a loja fotografar e ativar na vitrine!`
        : `Veículo cadastrado pelo lojista parceiro ${storeName} em ${city} - MT. Disponível para intermediação imediata.`,
      options: ["Vistoria Cautelar MT Car", "Documentação 2026 OK", "Intermediação Garantida"],
      image: allPhotos[0] || defaultImg,
      gallery: allPhotos.length > 0 ? allPhotos : [],
      fipeCode: "005400-1"
    };

    state.uploadedLojistaPhotos = [];
    const prevBox = document.getElementById("sell-car-photos-preview");
    if (prevBox) prevBox.innerHTML = "";

    loadStateFromStorage();
    state.vehicles.unshift(newVeh);
    persistAll();
    closeSellMyCarModal();
    renderPublicVitrine();
    if (state.currentStore) {
      renderLojistaDashboard();
    }
    window.MTCarsRealtime.emit("VEHICLE_ADDED", { vehicle: newVeh });
    if (waitCooperadoPhotos) {
      showToast(`📸 Veículo ${model} (${newRef}) cadastrado sem fotos! Já está ABERTO para todos os Cooperados irem até a loja fotografar!`, "amber");
    } else {
      showToast(`🚗 Veículo ${model} (${newRef}) cadastrado pelo lojista e publicado na Vitrine!`, "emerald");
    }
  }

  function openTrackOrderModal() {
    const modal = document.getElementById("track-order-modal");
    if (modal) {
      modal.classList.remove("hidden");
      modal.classList.add("flex");
      renderTrackOrderResult();
    }
  }

  function closeTrackOrderModal() {
    const modal = document.getElementById("track-order-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
  }

  function renderTrackOrderResult(queryPhone) {
    const box = document.getElementById("track-order-result-box");
    if (!box) return;
    const searchVal = (queryPhone || state.currentClient?.whatsapp || "").trim();
    const matchedLead = state.leads.find(
      (l) =>
        (searchVal && l.whatsapp.includes(searchVal)) ||
        (state.currentClient && l.name.toLowerCase() === state.currentClient.name.toLowerCase())
    ) || state.leads[0];

    const stageLabels = {
      visiting: "1. Lead Capturado na Central MT Car",
      bot_contacted: "2. Atendimento Automático Enviado no WhatsApp",
      in_service: "3. Cooperado MT Car em Atendimento",
      financing: "4. Visita Agendada na Loja Parceira",
      closed_won: "5. Negócio Fechado Direto com a Loja Parceira"
    };

    const matchedAppt = (state.appointments || []).find(
      (a) =>
        (searchVal && a.clientPhone.includes(searchVal)) ||
        (state.currentClient && a.clientName.toLowerCase() === state.currentClient.name.toLowerCase())
    );

    const apptHtml = matchedAppt
      ? `
        <div class="p-3.5 rounded-xl bg-amber-500/15 border-2 border-amber-500/50 space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-black text-amber-400">📅 VISITA AGENDADA • PROTOCOLO ${matchedAppt.protocol}</span>
            <span class="px-2 py-0.5 rounded bg-emerald-500 text-zinc-950 text-[10px] font-black">${matchedAppt.status}</span>
          </div>
          <div class="text-xs font-bold text-white">🏪 Loja: ${matchedAppt.garageName} (${matchedAppt.garageCity}-MT)</div>
          <div class="text-xs text-zinc-300">🗓️ Data: <strong>${matchedAppt.date}</strong> • ${matchedAppt.period}</div>
          <div class="text-[11px] text-zinc-400">Apresente o protocolo <strong>${matchedAppt.protocol}</strong> na loja para atendimento prioritário!</div>
        </div>
      `
      : "";

    box.innerHTML = `
      <div class="space-y-3">
        ${apptHtml}
        <div class="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-amber-400">PROTOCOLO DE ATENDIMENTO MT CAR</span>
            <span class="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold">Ativo</span>
          </div>
          <div class="text-sm text-white font-bold">${matchedLead.name} • ${matchedLead.city} - MT</div>
          <div class="text-xs text-zinc-300">Veículo de interesse: <strong class="text-white">${matchedLead.vehicleTitle}</strong> (${formatBRL(matchedLead.vehiclePrice)})</div>
          <div class="text-xs text-zinc-400">Pré-simulação: Entrada de <strong class="text-emerald-400">${formatBRL(matchedLead.downPayment)}</strong> em ${matchedLead.installments}x • Troca: ${matchedLead.tradeIn}</div>
          <div class="p-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-amber-300 font-semibold">
            Status Atual: ${stageLabels[matchedLead.stage] || "Em Andamento"} (${matchedLead.sellerName})
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // AGENDAMENTO DE VISITA VIP NA LOJA PARCEIRA (GERA PROTOCOLO #AG-XXXX)
  // =========================================================================
  function openScheduleVisitModal(vehicleId) {
    const v = state.vehicles.find((item) => item.id === vehicleId) || state.vehicles[0];
    if (!v) return;
    const storeProfile = window.MTCarsData.getStoreProfile(v);

    const modal = document.getElementById("schedule-visit-modal");
    if (!modal) return;

    const vehIdEl = document.getElementById("sched-vehicle-id");
    const summaryEl = document.getElementById("sched-vehicle-summary");
    const nameEl = document.getElementById("sched-client-name");
    const phoneEl = document.getElementById("sched-client-phone");
    const dateEl = document.getElementById("sched-date");

    if (vehIdEl) vehIdEl.value = v.id;
    if (nameEl && state.currentClient?.name) nameEl.value = state.currentClient.name;
    if (phoneEl && state.currentClient?.whatsapp) phoneEl.value = state.currentClient.whatsapp;
    if (dateEl) {
      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      dateEl.value = tomorrow;
    }

    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="flex items-center gap-3 p-3 rounded-xl bg-zinc-950 border border-zinc-800">
          <img src="${v.image}" class="w-20 h-14 rounded-lg object-cover border border-zinc-700 shrink-0" alt="${v.title}" />
          <div class="min-w-0 flex-1">
            <div class="text-xs font-black text-white truncate">${v.title} (${v.year})</div>
            <div class="text-xs font-extrabold text-emerald-400">${formatBRL(v.priceSale)} • ${v.ref}</div>
            <div class="text-[11px] text-amber-400 font-bold truncate">🏪 ${storeProfile.name} (${v.city}-MT)</div>
          </div>
        </div>
      `;
    }

    modal.classList.remove("hidden");
    modal.classList.add("flex");
    trackVisitorAction(`📅 Abriu Agendamento de Visita na Loja ${storeProfile.name} para ${v.title}`, v);
  }

  function closeScheduleVisitModal() {
    const modal = document.getElementById("schedule-visit-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
  }

  function submitScheduleVisitForm(e) {
    if (e) e.preventDefault();
    loadStateFromStorage();

    const vehicleId = document.getElementById("sched-vehicle-id")?.value;
    const v = state.vehicles.find((item) => item.id === vehicleId) || state.vehicles[0];
    if (!v) return;

    const clientName = (document.getElementById("sched-client-name")?.value || "").trim();
    const clientPhone = (document.getElementById("sched-client-phone")?.value || "").trim();
    const dateVal = document.getElementById("sched-date")?.value || new Date().toISOString().slice(0, 10);
    const periodVal = document.getElementById("sched-period")?.value || "Tarde (14h às 17h)";
    const paymentVal = document.getElementById("sched-payment")?.value || "Financiamento na Loja";
    const notesVal = (document.getElementById("sched-notes")?.value || "").trim();

    if (clientName.length < 2 || clientPhone.replace(/\D/g, "").length < 10) {
      showToast("⚠️ Preencha seu Nome e WhatsApp com DDD para gerar o Protocolo VIP!", "amber");
      return;
    }

    // Salva cliente identificado automaticamente
    state.currentClient = {
      name: clientName,
      whatsapp: clientPhone,
      city: state.currentClient?.city || v.city,
      capturedAt: Date.now()
    };
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER_LEAD, JSON.stringify(state.currentClient));
    updateClientHeaderStatus();

    const protocol = "#AG-" + Math.floor(4100 + Math.random() * 5800);
    const assignedSeller = state.sellers.find((s) => s.id === v.captadorId) || state.sellers[0];

    const newAppt = {
      id: "ag_" + Date.now(),
      protocol,
      clientName,
      clientPhone,
      clientCity: state.currentClient.city || v.city,
      vehicleId: v.id,
      vehicleRef: v.ref,
      vehicleTitle: `${v.title} (${v.year})`,
      vehiclePrice: v.priceSale,
      garageName: v.garageName || "Loja Parceira MT",
      garageOwner: v.garageOwner || "Gerente da Loja",
      garageWhatsapp: v.garageWhatsapp || "(65) 99999-9000",
      garageCity: v.city,
      date: dateVal,
      period: periodVal,
      paymentIntent: paymentVal,
      status: "Agendado",
      sellerId: assignedSeller.id,
      sellerName: assignedSeller.fullTitle,
      notes: notesVal || `Visita agendada pelo portal MT Car (${paymentVal}).`,
      createdAt: "Agora mesmo"
    };

    if (!Array.isArray(state.appointments)) state.appointments = [];
    state.appointments.unshift(newAppt);

    // Também cria/atualiza Lead direto na etapa "Visita Agendada na Loja" (financing)
    const existingLead = state.leads.find((l) => l.whatsapp === clientPhone && l.vehicleId === v.id);
    if (existingLead) {
      existingLead.stage = "financing";
      existingLead.notes = `📅 VISITA AGENDADA (${protocol}) na loja ${v.garageName} em ${dateVal} (${periodVal}) • ${paymentVal}.`;
    } else {
      state.leads.unshift({
        id: "lead_ag_" + Date.now(),
        visitorId: LIVE_CLIENT_VISITOR_ID,
        name: clientName,
        whatsapp: clientPhone,
        city: state.currentClient.city || v.city,
        stage: "financing",
        vehicleId: v.id,
        vehicleTitle: `${v.title} (${v.year})`,
        vehiclePrice: v.priceSale,
        downPayment: state.simulator?.downPayment || Math.round(v.priceSale * 0.3),
        installments: state.simulator?.installments || 48,
        tradeIn: paymentVal,
        sellerId: assignedSeller.id,
        sellerName: assignedSeller.fullTitle,
        createdAt: "Agora mesmo",
        notes: `📅 PROTOCOLO ${protocol} — Visita agendada na loja ${v.garageName} (${v.city}-MT) dia ${dateVal} (${periodVal}).`
      });
    }

    state.stats.leadsCapturedToday = (Number(state.stats.leadsCapturedToday) || 34) + 1;
    persistAll();

    trackVisitorAction(
      `📅 AGENDOU VISITA VIP (${protocol}) na loja ${v.garageName}: ${v.title} • ${dateVal} (${periodVal})`,
      v
    );
    window.MTCarsRealtime.playSound("sale_closed");
    window.MTCarsRealtime.emit("APPOINTMENT_CREATED", { appointment: newAppt });

    closeScheduleVisitModal();
    closeVehicleDetailModal();
    showToast(`✅ Visita Agendada! Seu Protocolo VIP é ${protocol}. Confirmando no WhatsApp do cooperado!`, "emerald");

    const msg = `Olá Central MT Car! Acabei de agendar uma visita pelo portal! 📅\n\n🎟️ *Protocolo VIP:* ${protocol}\n👤 *Cliente:* ${clientName}\n🚘 *Veículo:* ${v.title} (${v.year}) - ${v.ref}\n🏪 *Loja Parceira:* ${v.garageName} (${v.city}-MT)\n🗓️ *Data/Período:* ${dateVal} • ${periodVal}\n💳 *Intenção na Loja:* ${paymentVal}\n${notesVal ? `📝 *Obs:* ${notesVal}\n` : ""}\nPode confirmar meu horário com a loja?`;
    const sellerDigits = cleanPhoneDigits(assignedSeller.whatsapp || "65999110101");
    window.open(`https://wa.me/${sellerDigits}?text=${encodeURIComponent(msg)}`, "_blank");
  }

  function switchViewMode(targetMode, skipLoginModal = false) {
    if (targetMode === "admin" && !skipLoginModal && !sessionStorage.getItem("mtcars_admin_authenticated")) {
      window.MTCarsAdmin.openLoginModal();
      return;
    }

    state.viewMode = targetMode;
    const publicSection = document.getElementById("view-public-vitrine");
    const adminSection = document.getElementById("view-admin-warroom");
    const demoToggleBtnText = document.getElementById("demo-toggle-view-label");

    if (targetMode === "admin") {
      sessionStorage.setItem("mtcars_admin_authenticated", "true");
      if (publicSection) publicSection.classList.add("hidden");
      if (adminSection) adminSection.classList.remove("hidden");
      if (demoToggleBtnText) demoToggleBtnText.textContent = "Ir para Vitrine do Cliente";
      if (window.MTCarsAdmin) {
        window.MTCarsAdmin.renderSellerHeader();
        window.MTCarsAdmin.renderActiveTab();
      }
    } else {
      if (adminSection) adminSection.classList.add("hidden");
      if (publicSection) publicSection.classList.remove("hidden");
      if (demoToggleBtnText) demoToggleBtnText.textContent = "Ir para Painel dos 8 Vendedores";
      renderPublicVitrine();
    }

    updateDemoBarBadges();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleViewModeQuick() {
    if (state.viewMode === "public") {
      switchViewMode("admin", true);
      showToast("🛡️ Central de Guerra dos 8 Vendedores aberta!", "amber");
    } else {
      switchViewMode("public", true);
      showToast("🚘 Visão da Vitrine Pública do Cliente ativa!", "emerald");
    }
  }

  function updateDemoBarBadges() {
    const onlineCount = state.visitors.filter((v) => v.online).length;
    const badge = document.getElementById("demo-bar-online-count");
    if (badge) badge.textContent = `${onlineCount} online`;
  }

  // Filtros da Vitrine Pública (Também avisa o Radar ao Vivo!)
  function applyPublicFilters() {
    state.filters.search = document.getElementById("filter-search-input")?.value || "";
    state.filters.city = document.getElementById("filter-city-select")?.value || "";
    state.filters.category = document.getElementById("filter-category-select")?.value || "";
    state.filters.priceRange = document.getElementById("filter-price-select")?.value || "";
    state.filters.minYear = document.getElementById("filter-year-select")?.value || "";
    state.filters.transmission = document.getElementById("filter-transmission-select")?.value || "";
    state.filters.sortBy = document.getElementById("filter-sort-select")?.value || "featured";

    const parts = [];
    if (state.filters.search) parts.push(`busca "${state.filters.search}"`);
    if (state.filters.category) parts.push(state.filters.category);
    if (state.filters.city) parts.push(`em ${state.filters.city}-MT`);
    if (parts.length > 0) {
      trackVisitorAction(`🔍 Filtrando na Vitrine: ${parts.join(" • ")}`);
    }

    renderPublicVitrine();
  }

  function setQuickCategoryFilter(cat) {
    state.filters.category = state.filters.category === cat ? "" : cat;
    const catSelect = document.getElementById("filter-category-select");
    if (catSelect) catSelect.value = state.filters.category;
    document.querySelectorAll(".quick-cat-pill").forEach((btn) => {
      const btnCat = btn.getAttribute("data-cat") || "";
      if (btnCat === state.filters.category) {
        btn.className = "quick-cat-pill px-4 py-2 rounded-xl text-xs font-bold bg-blue-700 text-white keep-white-text border border-blue-500 shadow transition inline-flex items-center gap-1.5";
      } else {
        btn.className = "quick-cat-pill px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900/90 text-zinc-300 border border-zinc-800 hover:border-zinc-600 transition inline-flex items-center gap-1.5";
      }
    });
    trackVisitorAction(state.filters.category ? `🚜 Filtrou categoria: ${state.filters.category}` : `🚘 Visualizando todas as categorias na Vitrine`);
    renderPublicVitrine();
  }

  function clearPublicFilters() {
    state.filters = {
      search: "",
      city: "",
      category: "",
      priceRange: "",
      minYear: "",
      transmission: "",
      sortBy: "featured"
    };
    state.detectedCity = "";
    ["filter-search-input", "filter-city-select", "filter-category-select", "filter-price-select", "filter-year-select", "filter-transmission-select", "header-city-select"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    setQuickCategoryFilter("");
    renderPublicVitrine();
  }

  function resetDemoEnvironment() {
    window.MTCarsData.resetAllDemoData();
    localStorage.removeItem("mtcars_live_feed_v1");
    state.currentClient = null;
    state.detectedCity = "";
    state.liveFeed = [];
    loadStateFromStorage();
    ensureLiveSessionVisitor();
    updateClientHeaderStatus();
    renderPublicVitrine();
    updateDemoBarBadges();
    initScrollAnimations();
    if (window.location.protocol.startsWith("http")) {
      fetch("/api/reset", { method: "POST" }).catch(() => {});
    }
    window.MTCarsRealtime.emit("DEMO_RESET", { visitorId: LIVE_CLIENT_VISITOR_ID });
    if (state.viewMode === "admin" && window.MTCarsAdmin) {
      window.MTCarsAdmin.renderSellerHeader();
      window.MTCarsAdmin.renderActiveTab();
    }
    showToast("🔄 Banco de Dados e Demonstração restaurados para o Take 1!", "emerald");
  }

  function showToast(message, tone = "emerald") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const borderColors = {
      emerald: "border-emerald-500/70 bg-zinc-900/95 text-emerald-300",
      amber: "border-amber-500/70 bg-zinc-900/95 text-amber-300",
      red: "border-blue-500/70 bg-zinc-900/95 text-blue-300"
    };

    const toast = document.createElement("div");
    toast.className = `px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md text-xs font-bold flex items-center gap-2.5 transition-all duration-300 ${borderColors[tone] || borderColors.emerald}`;
    toast.innerHTML = `
      <span class="flex-1">${message}</span>
      <button onclick="this.parentElement.remove()" class="text-zinc-400 hover:text-white">✕</button>
    `;

    container.appendChild(toast);
    setTimeout(() => {
      if (toast && toast.parentNode) toast.remove();
    }, 5000);
  }

  // Alternador de Tema Prático (Fundo Branco Padrão x Modo Escuro Opcional)
  function toggleThemeMode() {
    const htmlEl = document.documentElement;
    const isLight = htmlEl.classList.toggle("theme-light");
    localStorage.setItem("mtcars_theme_mode_v3", isLight ? "light" : "dark");
    const labelEl = document.getElementById("theme-toggle-label");
    if (labelEl) {
      labelEl.textContent = isLight ? "🌙 Mudar Fundo (Escuro)" : "☀️ Fundo Branco Padrão";
    }
    showToast(isLight ? "☀️ Fundo Branco Padrão ativado!" : "🌙 Fundo Escuro ativado!", "emerald");
  }

  // Comparador Prático de Veículos (Até 3 carros lado a lado)
  function toggleCompareVehicle(vehicleId) {
    if (!Array.isArray(state.compareList)) state.compareList = [];
    const idx = state.compareList.indexOf(vehicleId);
    const v = state.vehicles.find((item) => item.id === vehicleId);

    if (idx >= 0) {
      state.compareList.splice(idx, 1);
      showToast(`Removido do comparador: ${v ? v.title : ""}`, "amber");
    } else {
      if (state.compareList.length >= 3) {
        showToast("⚠️ Você pode comparar até 3 veículos por vez.", "amber");
        return;
      }
      state.compareList.push(vehicleId);
      if (v) {
        trackVisitorAction(`⚖️ Adicionou ao Comparador: ${v.title} (${formatBRL(v.priceSale)})`, v);
      }
      showToast(`⚖️ ${v ? v.title : "Veículo"} adicionado ao comparador (${state.compareList.length}/3)!`, "emerald");
    }

    updateCompareFloatingBar();
    renderPublicVitrine();
  }

  function updateCompareFloatingBar() {
    const bar = document.getElementById("compare-floating-bar");
    const countEl = document.getElementById("compare-bar-count");
    if (!bar) return;
    const list = state.compareList || [];
    if (list.length > 0) {
      bar.classList.remove("hidden");
      bar.classList.add("flex");
      if (countEl) countEl.textContent = `${list.length} selecionado(s)`;
    } else {
      bar.classList.add("hidden");
      bar.classList.remove("flex");
    }
  }

  function openCompareModal() {
    const list = (state.compareList || []).map((id) => state.vehicles.find((v) => v.id === id)).filter(Boolean);
    if (!list.length) return;
    const modal = document.getElementById("compare-vehicles-modal");
    const content = document.getElementById("compare-vehicles-content");
    if (!modal || !content) return;

    content.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-${list.length} gap-4">
        ${list
          .map((v) => {
            const fipeDiff = Number(v.priceFipe) - Number(v.priceSale);
            const estInst = calculateInstallment(v.priceSale, Math.round(v.priceSale * 0.3), 48);
            return `
              <div class="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                <img src="${v.image}" class="w-full h-40 object-cover rounded-xl" alt="${v.title}" />
                <div>
                  <span class="text-[10px] font-bold uppercase text-blue-400">${v.category} • 📍 ${v.city}-MT</span>
                  <h4 class="text-base font-extrabold text-white">${v.title}</h4>
                </div>
                <div class="space-y-1.5 text-xs border-t border-zinc-800 pt-2.5">
                  <div class="flex justify-between"><span class="text-zinc-400">Preço MT Cars:</span> <strong class="text-white">${formatBRL(v.priceSale)}</strong></div>
                  <div class="flex justify-between"><span class="text-zinc-400">Tabela FIPE:</span> <span class="text-zinc-300">${formatBRL(v.priceFipe)}</span></div>
                  <div class="flex justify-between"><span class="text-zinc-400">Economia Real:</span> <strong class="text-emerald-400">${fipeDiff > 0 ? "-" + formatBRL(fipeDiff) : "Na FIPE"}</strong></div>
                  <div class="flex justify-between"><span class="text-zinc-400">Ano / KM:</span> <span class="text-white">${v.year} • ${Number(v.km).toLocaleString("pt-BR")} km</span></div>
                  <div class="flex justify-between"><span class="text-zinc-400">Câmbio / Comb.:</span> <span class="text-white">${v.transmission} / ${v.fuel}</span></div>
                  <div class="flex justify-between"><span class="text-zinc-400">Parcela 48x:</span> <strong class="text-amber-400">${formatBRL(estInst)}/mês</strong></div>
                </div>
                <button
                  onclick="MTCarsApp.closeCompareModal(); MTCarsApp.openVehicleDetail('${v.id}');"
                  class="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white keep-white-text font-bold text-xs transition"
                >
                  Simular Este Veículo
                </button>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }

  function closeCompareModal() {
    const modal = document.getElementById("compare-vehicles-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
  }

  // =========================================================================
  // 1. LIGHTBOX DE FOTOS EM TELA CHEIA COM ZOOM E CARROSSEL (DETALHE DO CARRO)
  // =========================================================================
  let lightboxState = {
    vehicleId: null,
    images: [],
    currentIndex: 0,
    zoomed: false
  };

  function openFullscreenLightbox(vehicleId, startIndex = 0) {
    const v = state.vehicles.find((item) => item.id === vehicleId);
    if (!v) return;
    const imgs = Array.isArray(v.gallery) && v.gallery.length ? v.gallery : [v.image];

    lightboxState = {
      vehicleId: v.id,
      title: `${v.title} (${v.year}) — ${formatBRL(v.priceSale)}`,
      images: imgs,
      currentIndex: Math.max(0, Math.min(startIndex, imgs.length - 1)),
      zoomed: false
    };

    const modal = document.getElementById("fullscreen-lightbox-modal");
    if (!modal) return;
    renderLightboxSlide();
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    trackVisitorAction(`🔍 Ampliou fotos em Tela Cheia: ${v.title} (Foto ${lightboxState.currentIndex + 1}/${imgs.length})`, v);
  }

  function renderLightboxSlide() {
    const imgEl = document.getElementById("lightbox-main-img");
    const titleEl = document.getElementById("lightbox-title");
    const counterEl = document.getElementById("lightbox-counter");
    const thumbsEl = document.getElementById("lightbox-thumbs");
    const zoomBtnEl = document.getElementById("lightbox-zoom-btn");

    const total = lightboxState.images.length;
    const idx = lightboxState.currentIndex;
    const currentUrl = lightboxState.images[idx] || "";

    if (imgEl) {
      imgEl.src = currentUrl;
      imgEl.style.transform = lightboxState.zoomed ? "scale(1.85)" : "scale(1)";
      imgEl.style.cursor = lightboxState.zoomed ? "zoom-out" : "zoom-in";
    }
    if (titleEl) titleEl.textContent = lightboxState.title || "Visualizador em Tela Cheia MT Car";
    if (counterEl) counterEl.textContent = `Foto ${idx + 1} de ${total}`;
    if (zoomBtnEl) {
      zoomBtnEl.textContent = lightboxState.zoomed ? "🔎 Reduzir Zoom (1x)" : "🔍 Dar Super Zoom (2x)";
    }

    if (thumbsEl) {
      thumbsEl.innerHTML = lightboxState.images
        .map(
          (url, i) => `
          <button
            type="button"
            onclick="MTCarsApp.setLightboxIndex(${i})"
            class="w-20 h-14 rounded-xl overflow-hidden border-2 transition shrink-0 ${
              i === idx ? "border-amber-400 scale-105 shadow-lg" : "border-zinc-700 opacity-60 hover:opacity-100"
            }"
          >
            <img src="${url}" class="w-full h-full object-cover" alt="Foto ${i + 1}" />
          </button>
        `
        )
        .join("");
    }
  }

  function setLightboxIndex(newIdx) {
    const total = lightboxState.images.length;
    if (!total) return;
    lightboxState.currentIndex = (newIdx + total) % total;
    lightboxState.zoomed = false;
    renderLightboxSlide();
  }

  function nextLightboxPhoto(step = 1) {
    setLightboxIndex(lightboxState.currentIndex + step);
  }

  function toggleLightboxZoom() {
    lightboxState.zoomed = !lightboxState.zoomed;
    renderLightboxSlide();
  }

  function closeFullscreenLightbox() {
    const modal = document.getElementById("fullscreen-lightbox-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
    lightboxState.zoomed = false;
  }

  // Atalhos de teclado (Setas Esquerda/Direita e ESC) para a Tela Cheia
  window.addEventListener("keydown", (e) => {
    const modal = document.getElementById("fullscreen-lightbox-modal");
    if (!modal || modal.classList.contains("hidden")) return;
    if (e.key === "Escape") closeFullscreenLightbox();
    if (e.key === "ArrowRight") nextLightboxPhoto(1);
    if (e.key === "ArrowLeft") nextLightboxPhoto(-1);
  });

  // =========================================================================
  // 2. UPLOAD REAL DE MÚLTIPLAS FOTOS DIRETO DO CELULAR / PC (COM COMPRESSÃO HD)
  // =========================================================================
  function compressImageFileToDataUrl(file, maxWidth = 1100, quality = 0.82) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => resolve(ev.target.result);
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleMultiPhotoUpload(inputEl, targetContext = "lojista") {
    const files = Array.from(inputEl?.files || []).slice(0, 12);
    if (!files.length) return;

    showToast(`📸 Processando ${files.length} foto(s) em alta definição...`, "amber");
    const dataUrls = [];
    for (const file of files) {
      const compressed = await compressImageFileToDataUrl(file);
      dataUrls.push(compressed);
    }

    if (targetContext === "lojista") {
      state.uploadedLojistaPhotos = dataUrls;
      const waitCheck = document.getElementById("sell-car-wait-photos");
      if (waitCheck) waitCheck.checked = false;
      const prevBox = document.getElementById("sell-car-photos-preview");
      if (prevBox) {
        prevBox.innerHTML = dataUrls
          .map((u, i) => `<img src="${u}" class="w-16 h-12 object-cover rounded-lg border border-emerald-500" title="Foto ${i + 1}" />`)
          .join("");
      }
    } else if (targetContext === "admin") {
      state.uploadedAdminPhotos = dataUrls;
      const urlInput = document.getElementById("new-veh-image");
      if (urlInput && dataUrls[0]) urlInput.value = dataUrls[0];
      const prevBox = document.getElementById("admin-veh-photos-preview");
      if (prevBox) {
        prevBox.innerHTML = dataUrls
          .map((u, i) => `<img src="${u}" class="w-16 h-12 object-cover rounded-lg border border-emerald-500" title="Foto ${i + 1}" />`)
          .join("");
      }
    }

    showToast(`✅ ${dataUrls.length} foto(s) carregadas da galeria e prontas para salvar!`, "emerald");
  }

  // =========================================================================
  // 3. BARRA DE MARCAS CLICÁVEIS ESTILO "USADO FÁCIL"
  // =========================================================================
  function setQuickBrandFilter(brandName) {
    const searchInput = document.getElementById("filter-search-input");
    const current = (searchInput?.value || "").trim();
    const newVal = current.toLowerCase() === brandName.toLowerCase() ? "" : brandName;
    if (searchInput) searchInput.value = newVal;

    document.querySelectorAll(".quick-brand-pill").forEach((btn) => {
      const b = btn.getAttribute("data-brand") || "";
      if (b.toLowerCase() === newVal.toLowerCase()) {
        btn.className = "quick-brand-pill px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-zinc-950 border border-amber-400 shadow transition";
      } else {
        btn.className = "quick-brand-pill px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 text-zinc-300 border border-zinc-800 hover:border-blue-500 transition";
      }
    });

    applyPublicFilters();
  }

  function init() {
    // Sempre inicia com FUNDO BRANCO POR PADRÃO (a menos que a pessoa clique no botão para mudar)
    const savedTheme = localStorage.getItem("mtcars_theme_mode_v3");
    if (savedTheme !== "dark") {
      document.documentElement.classList.add("theme-light");
      const labelEl = document.getElementById("theme-toggle-label");
      if (labelEl) labelEl.textContent = "🌙 Mudar Fundo (Escuro)";
    } else {
      document.documentElement.classList.remove("theme-light");
      const labelEl = document.getElementById("theme-toggle-label");
      if (labelEl) labelEl.textContent = "☀️ Fundo Branco Padrão";
    }
    loadStateFromStorage();
    ensureLiveSessionVisitor();
    initCitiesAndSelectors();
    updateClientHeaderStatus();
    renderPublicVitrine();
    updateDemoBarBadges();
    initScrollAnimations();

    // Verifica se a aba foi aberta com ?view=admin (Ex: Segunda Aba lado a lado)
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "admin") {
      switchViewMode("admin", true);
    } else {
      initSmartLeadGateTimer();
    }

    // Inicializa Motor Quad-Sync Realtime
    window.MTCarsRealtime.init((eventPayload) => {
      loadStateFromStorage();
      updateDemoBarBadges();
      if (eventPayload.type === "BOT_DISPATCHED" && eventPayload.data?.log) {
        window.MTCarsRealtime.playSound("whatsapp_bot");
        showWhatsAppSmartphoneNotification(eventPayload.data.log);
      } else if (eventPayload.type === "VISITOR_UPDATED" || eventPayload.type === "NEW_VISITOR_SIMULATED") {
        window.MTCarsRealtime.playSound("radar_ping");
      } else if (eventPayload.type === "LEAD_LOCKED") {
        window.MTCarsRealtime.playSound("lead_locked");
      } else if (eventPayload.type === "VEHICLE_SOLD") {
        window.MTCarsRealtime.playSound("sale_closed");
      }

      if (state.viewMode === "admin" && window.MTCarsAdmin) {
        window.MTCarsAdmin.renderSellerHeader();
        window.MTCarsAdmin.renderActiveTab(eventPayload.data?.visitorId || LIVE_CLIENT_VISITOR_ID);
      } else {
        renderPublicVitrine();
      }
    });
  }

  return {
    LIVE_CLIENT_VISITOR_ID,
    state,
    init,
    loadStateFromStorage,
    persistAll,
    formatBRL,
    formatBRLWithCents,
    maskPhone,
    cleanPhoneDigits,
    calculateInstallment,
    detectUserLocation,
    renderPublicVitrine,
    renderPublicPartnerStores,
    filterByStoreName,
    setCardPhoto,
    stepCardPhoto,
    onCardTouchStart,
    onCardTouchEnd,
    stepHeroPhoto,
    setScrollyStep,
    onCardHover,
    openVehicleDetail,
    closeVehicleDetailModal,
    onSimulatorChange,
    requestSpecialistFromSimulator,
    openLeadGateModal,
    closeLeadGateModal,
    onGateLiveTyping,
    submitLeadGateForm,
    triggerExitRetargetingBot,
    simulateNewIncomingVisitor,
    openSecondTabAdminRadar,
    openSellMyCarModal,
    closeSellMyCarModal,
    submitSellMyCarForm,
    openTrackOrderModal,
    closeTrackOrderModal,
    renderTrackOrderResult,
    switchViewMode,
    toggleViewModeQuick,
    applyPublicFilters,
    setQuickCategoryFilter,
    clearPublicFilters,
    resetDemoEnvironment,
    populateCityDropdowns,
    showToast,
    toggleThemeMode,
    toggleCompareVehicle,
    openCompareModal,
    closeCompareModal,
    openFullscreenLightbox,
    setLightboxIndex,
    nextLightboxPhoto,
    toggleLightboxZoom,
    closeFullscreenLightbox,
    handleMultiPhotoUpload,
    setQuickBrandFilter,
    openScheduleVisitModal,
    closeScheduleVisitModal,
    submitScheduleVisitForm,
    openLojistaPortal,
    openLojistaLoginModal,
    closeLojistaLoginModal,
    submitLojistaLogin,
    loginAsAdminMasterStore,
    quickLoginStore,
    logoutLojista,
    renderLojistaDashboard,
    closeLojistaDashboard,
    setLojistaDashTab,
    setLojistaAdminSearch,
    openNewVehicleForStore,
    openEditStoreModal,
    closeEditStoreModal,
    handleStoreImageUpload,
    removeEditStoreMedia,
    submitEditStoreForm,
    openStorePhotoLightbox,
    lojistaToggleVehicleStatus,
    lojistaSaveStoreBio,
    compressImageFileToDataUrl
  };
})();
