function formatPriceRuble(price) {
  const rubles = Math.floor(price);
  const kopecks = Math.round((price - rubles) * 100);
  return `цена ${rubles} руб ${kopecks.toString().padStart(2, "0")} коп`;
}

function formatMoney(value) {
  const roundedValue = Math.round((value + Number.EPSILON) * 100) / 100;
  return `${roundedValue.toLocaleString("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₽`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>'"]/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "'": "&#39;",
        '"': "&quot;",
      })[char],
  );
}

function fetchProductsFromApi() {
  return fetch("/api/products")
    .then((response) => {
      if (!response.ok)
        throw new Error(`Каталог недоступен: ${response.status}`);
      return response.json();
    })
    .then((products) => {
      if (!Array.isArray(products))
        throw new Error("Сервер вернул некорректный каталог");
      return products;
    });
}

function fetchProducts() {
  const loadStaticCatalog = () =>
    fetch("products.json").then((response) => {
      if (!response.ok) throw new Error(`Catalog unavailable: ${response.status}`);
      return response.json();
    });

  return fetchProductsFromApi()
    .catch(loadStaticCatalog)
    .then((products) => {
      if (!Array.isArray(products)) throw new Error("Invalid catalog data");
      return products;
    });
}

function renderCatalogCards(products) {
  const renderBox = document.getElementById("catalogRenderBox");
  if (!renderBox) return;

  renderBox.innerHTML = "";
  const isMainPage = !window.location.href.includes("catalog.html");
  const productsToRender = isMainPage ? products.slice(0, 4) : products;

  productsToRender.forEach((brick) => {
    const title = escapeHtml(brick.title);
    const image = escapeHtml(brick.img);
    const meta = escapeHtml(brick.meta);
    const description = escapeHtml(
      brick.description || brick.desc || "Описание уточняйте у менеджера.",
    );
    const size = escapeHtml(brick.size);
    const surface = escapeHtml(brick.surface);
    const category = escapeHtml(brick.category);
    const cardHTML = `
            <a href="product.html?id=${Number(brick.id)}" class="showcase-card" data-category="${category}">
                <div class="showcase-img-box">
                    <div class="brick-texture-overlay"></div>
                    <img src="${image}" alt="${title}" class="catalog-brick-photo" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
                    <span class="brick-fallback-icon" style="display:none;">🧱</span>
                </div>
                <div class="showcase-info">
                    <span class="showcase-meta">${meta}</span>
                    <h3>${title}</h3>
                    <div class="catalog-brick-price-tag">${formatMoney(Number(brick.price) || 0)}</div>
                    <p class="showcase-short-desc">${description}</p>
                    <div class="showcase-detailed-specs">
                        <div class="spec-row"><span>Размер:</span> <strong>${size}</strong></div>
                        <div class="spec-row"><span>Поверхность:</span> <strong>${surface}</strong></div>
                    </div>
                </div>
            </a>
        `;
    renderBox.insertAdjacentHTML("beforeend", cardHTML);
  });
}
document.addEventListener("DOMContentLoaded", () => {
  const calcModal = document.getElementById("calcModal");
  const openCalcBtn = document.getElementById("open-calc-trigger");
  const closeCalc = document.getElementById("closeCalc");
  const brickQuantity = document.getElementById("brickQuantity");
  const totalSum = document.getElementById("totalSum");
  const brickSelect = document.getElementById("brickSelect");

  const basePriceTag = document.getElementById("calcBasePriceTag");
  const calcSubmitBtn = document.getElementById("calcSubmitBtn");

  const calcTitle = document.getElementById("calcModalTitle");
  const calcSubtitle = document.getElementById("calcModalSubtitle");
  const selectContainer = document.getElementById("calcSelectContainer");
  const inputLabel = document.getElementById("calcInputLabel");

  const modeBtnPcs = document.getElementById("modeBtnPcs");
  const modeBtnSqm = document.getElementById("modeBtnSqm");

  const leadInput = document.getElementById("lead-brick-select");
  const leadSubmitBtn = document.getElementById("lead-submit-btn");

  const leadQuantityTitle = document.getElementById("lead-quantity-title");
  const leadQuantityValue = document.getElementById("lead-quantity-value");
  const leadQuantityBlock = document.getElementById("lead-quantity-display");

  const leadPcsBlock = document.getElementById("lead-pcs-display");
  const leadPcsValue = document.getElementById("lead-pcs-value");

  const leadPriceTag = document.getElementById("lead-final-price");
  const leadSumBlock = document.getElementById("lead-sum-display");

  const exactReckePrice = 82.35;
  let isAreaMode = false; // false = штуки, true = кв.м.
  const savedBrick = localStorage.getItem("selectedBrick");

  function selectSavedBrick() {
    if (!savedBrick || !brickSelect) return;

    const savedOption = Array.from(brickSelect.options).find(
      (option) =>
        option.text.trim().toUpperCase() === savedBrick.trim().toUpperCase(),
    );

    if (!savedOption) return;

    brickSelect.value = savedOption.value;
    if (basePriceTag) {
      const currentPrice = parseFloat(brickSelect.value) || exactReckePrice;
      basePriceTag.innerHTML = `${currentPrice.toLocaleString("ru-RU", { minimumFractionDigits: 2 })} <span style="font-size: 11px; color: #64748b; font-weight: 700;">₽/ШТ.</span>`;
    }
  }

  if (brickSelect) {
    brickSelect.innerHTML =
      '<option value="" disabled selected hidden>— Нажмите, чтобы выбрать кирпич —</option>';

    fetchProducts()
      .then((bricksData) => {
        if (Array.isArray(bricksData)) {
          bricksData.forEach((brick) => {
            const option = document.createElement("option");
            option.value = brick.price;
            option.textContent = brick.title;
            option.dataset.size = brick.size || "";
            option.dataset.priceUnit = "piece";
            brickSelect.appendChild(option);
          });
          selectSavedBrick();
          calculateTotal();
        }
      })
      .catch((error) =>
        console.error("Ошибка загрузки списка кирпичей в калькулятор:", error),
      );
  }
  // ФУНКЦИЯ ПЕРЕКЛЮЧЕНИЯ ИНТЕРФЕЙСА ТУМБЛЕРОМ
  function setCalculatorMode(toAreaMode) {
    isAreaMode = toAreaMode;

    if (isAreaMode) {
      // Включаем режим кв.м.
      if (modeBtnSqm) {
        modeBtnSqm.style.background = "#151515";
        modeBtnSqm.style.color = "#ffffff";
      }
      if (modeBtnPcs) {
        modeBtnPcs.style.background = "transparent";
        modeBtnPcs.style.color = "#666666";
      }
      if (inputLabel)
        inputLabel.textContent = "ПЛОЩАДЬ СТЕН ОБЛИЦОВКИ (В КВ. М.):";
      if (brickQuantity) brickQuantity.placeholder = "Например: 120";
    } else {
      // Включаем режим штук
      if (modeBtnPcs) {
        modeBtnPcs.style.background = "#151515";
        modeBtnPcs.style.color = "#ffffff";
      }
      if (modeBtnSqm) {
        modeBtnSqm.style.background = "transparent";
        modeBtnSqm.style.color = "#666666";
      }
      if (inputLabel)
        inputLabel.textContent = "УКАЖИТЕ ОБЪЕМ ЗАКАЗА (В ШТУКАХ):";
      if (brickQuantity) brickQuantity.placeholder = "Например: 3000";
    }

    if (brickQuantity) brickQuantity.value = "";
    if (totalSum) totalSum.textContent = "0 ₽";
  }

  // Вешаем клики на кнопки тумблера
  if (modeBtnPcs)
    modeBtnPcs.addEventListener("click", () => setCalculatorMode(false));
  if (modeBtnSqm)
    modeBtnSqm.addEventListener("click", () => setCalculatorMode(true));

  function getPiecesPerSqm(sizeStr) {
    if (!sizeStr) return 60; // запасной вариант, если у кирпича почему-то нет размера

    const nums = sizeStr.replace(",", ".").match(/[\d.]+/g);
    if (!nums || nums.length < 3) return 60;

    const lengthMm = parseFloat(nums[0]); // длина
    const heightMm = parseFloat(nums[2]); // высота (3-е число)

    const jointMm = 10; // толщина шва кладки
    const faceWidthM = (lengthMm + jointMm) / 1000;
    const faceHeightM = (heightMm + jointMm) / 1000;

    return 1 / (faceWidthM * faceHeightM);
  }

  function calculateTotal() {
    if (!brickQuantity || !totalSum) return;

    const inputValue = parseFloat(brickQuantity.value) || 0;
    if (inputValue <= 0) {
      totalSum.textContent = formatMoney(0);
      return;
    }

    const currentPrice = brickSelect
      ? parseFloat(brickSelect.value) || exactReckePrice
      : exactReckePrice;

    const selectedOption = brickSelect
      ? brickSelect.options[brickSelect.selectedIndex]
      : null;
    const isSqmPrice = selectedOption
      ? selectedOption.dataset.priceUnit === "sqm"
      : false;
    const piecesPerSqm = selectedOption
      ? getPiecesPerSqm(selectedOption.dataset.size)
      : 60;

    if (isAreaMode) {
      if (isSqmPrice) {
        const finalCost = inputValue * currentPrice;
        const approxPieces = Math.ceil(inputValue * piecesPerSqm);
        totalSum.innerHTML = `${formatMoney(finalCost)} <br><span style="font-size:12px; color:#64748b; font-weight:600; display:block; margin-top:4px;">(Объем заказа: ≈${approxPieces.toLocaleString("ru-RU")} шт.)</span>`;
      } else {
        const totalPieces = Math.ceil(inputValue * piecesPerSqm);
        const finalCost = totalPieces * currentPrice;
        totalSum.innerHTML = `${formatMoney(finalCost)} <br><span style="font-size:12px; color:#64748b; font-weight:600; display:block; margin-top:4px;">(Объем заказа: ${totalPieces.toLocaleString("ru-RU")} шт.)</span>`;
      }
    } else {
      if (isSqmPrice) {
        const areaM2 = inputValue / piecesPerSqm;
        const finalCost = areaM2 * currentPrice;
        totalSum.textContent = formatMoney(finalCost);
      } else {
        const finalCost = inputValue * currentPrice;
        totalSum.textContent = formatMoney(finalCost);
      }
    }
  }

  if (brickQuantity) brickQuantity.addEventListener("input", calculateTotal);

  if (brickSelect) {
    brickSelect.addEventListener("change", function () {
      if (basePriceTag) basePriceTag.textContent = this.value + " ₽/шт.";
      calculateTotal();
    });
  }
  // ==========================================================================
  // СИСТЕМА ПРИЕМА СИГНАЛА АВТОПИЛОТА (ИЗ КАРТОЧКИ ТОВАРА )
  // ==========================================================================
  if (savedBrick && calcModal) {
    setCalculatorMode(true);
    calcModal.classList.add("active");
    document.body.style.overflow = "hidden";

    if (calcTitle)
      calcTitle.innerHTML = `Расчет сметы:<br><span style="color:#e11d48; font-size:18px;">${escapeHtml(savedBrick)}</span>`;
    if (selectContainer)
      selectContainer.style.setProperty("display", "none", "important");

    // Вычищаем оперативную память
    localStorage.removeItem("selectedBrick");
    localStorage.removeItem("selectedBrickPrice");
  }

  // КНОПКА ОТКРЫТИЯ С СТРАНИЦЫ КАРТОЧКИ ТОВАРА (Фикс поиска по JSON вместо старой базы)
  const productBtn = document.querySelector(".product-order-submit");
  if (productBtn) {
    productBtn.addEventListener("click", function (e) {
      e.preventDefault();
      const productTitleElement = document.querySelector("h1");
      const productTitle = productTitleElement
        ? productTitleElement.textContent.trim()
        : "КИРПИЧ РИГЕЛЬНЫЙ ЖЕЛЕЗНОГОРСКИЙ КРАФТ";

      fetchProducts()
        .then((bricksData) => {
          let cleanPrice = exactReckePrice;
          if (Array.isArray(bricksData)) {
            const foundBrick = bricksData.find(
              (b) =>
                b.title.trim().toUpperCase() === productTitle.toUpperCase(),
            );
            if (foundBrick) cleanPrice = foundBrick.price;
          }
          localStorage.setItem("selectedBrick", productTitle);
          localStorage.setItem("selectedBrickPrice", cleanPrice);
          window.location.href = "index.html";
        })
        .catch(() => {
          localStorage.setItem("selectedBrick", productTitle);
          localStorage.setItem("selectedBrickPrice", exactReckePrice);
          window.location.href = "index.html";
        });
    });
  }

  // Передача расчёта в форму заявки.
  if (false && calcSubmitBtn) {
    calcSubmitBtn.addEventListener("click", function (e) {
      e.preventDefault();
      const quantity = parseFloat(brickQuantity.value) || 0;

      if (quantity <= 0) {
        alert(
          isAreaMode
            ? "Пожалуйста, введите площадь стен!"
            : "Пожалуйста, введите количество кирпича!",
        );
        return;
      }

      if (leadInput && leadSubmitBtn) {
        let fullBrickName = brickSelect
          ? brickSelect.options[brickSelect.selectedIndex].text
          : "";
        leadInput.value = fullBrickName.toUpperCase();
        leadInput.style.setProperty("text-overflow", "clip", "important");
        // Вычищаем глобальную переменную, чтобы при следующем открытии ничего не двоилось
        if (typeof selectedBrickName !== "undefined") {
          selectedBrickName = "";
        }

        const rawSumText = totalSum.innerText || totalSum.textContent;
        const lines = rawSumText.split("\n");
        const quantityValue = parseFloat(
          brickQuantity.value || 0,
        ).toLocaleString("ru-RU");

        if (isAreaMode) {
          if (leadQuantityTitle) leadQuantityTitle.textContent = "ПЛОЩАДЬ:";
          if (leadQuantityValue)
            leadQuantityValue.textContent = quantityValue + " М²";
          if (leadPcsBlock) {
            leadPcsBlock.style.display = "block";
            leadPcsBlock.classList.add("active");
          }
        } else {
          if (leadQuantityTitle) leadQuantityTitle.textContent = "КОЛИЧЕСТВО:";
          if (leadQuantityValue)
            leadQuantityValue.textContent = quantityValue + " ШТ.";
          if (leadPcsBlock) {
            leadPcsBlock.style.display = "none";
            leadPcsBlock.classList.remove("active"); //
          }
        }

        if (leadQuantityBlock) leadQuantityBlock.style.display = "block";

        if (isAreaMode && leadPcsBlock && leadPcsValue) {
          const pcsLine = lines.find((line) =>
            line.toLowerCase().includes("объем заказа:"),
          );
          if (pcsLine) {
            const cleanPcs = pcsLine
              .replace(/объем заказа:/i, "")
              .replace(/[\(\):]/g, "")
              .trim()
              .toUpperCase();
            leadPcsValue.textContent = cleanPcs;
          }
        }

        if (leadPriceTag && leadSumBlock) {
          const cleanPrice = lines[0] ? lines[0].trim() : "0 ₽";
          leadPriceTag.textContent = cleanPrice;
          leadSumBlock.style.setProperty("display", "block", "important");
        }

        leadSubmitBtn.textContent = "ОТПРАВИТЬ РАСЧЁТ МЕНЕДЖЕРУ";

        // Мягко закрываем окно калькулятора
        if (calcModal) {
          calcModal.classList.remove("active");
          document.body.style.overflow = "";
        }

        // Плавно летим вниз к форме контактов
        const targetForm = document.querySelector(".custom-form-header");
        if (targetForm) {
          const headerOffset = 100;
          const elementPosition = targetForm.getBoundingClientRect().top;
          const offsetPosition =
            elementPosition + window.pageYOffset - headerOffset;
          window.scrollTo({ top: offsetPosition, behavior: "smooth" });
        }
      } else {
        // Если мы тестируем калькулятор в каталоге или карточке товара — запоминаем объём и летим на главную!
        let currentBrickName =
          typeof selectedBrickName !== "undefined" && selectedBrickName
            ? selectedBrickName
            : brickSelect
              ? brickSelect.options[brickSelect.selectedIndex].text
              : "";

        localStorage.setItem("selectedBrick", currentBrickName);
        localStorage.setItem(
          "selectedBrickPrice",
          brickSelect ? brickSelect.value : exactReckePrice,
        );

        // Перенаправляем человека на главную страницу прямо к форме контактов!
        window.location.href = "index.html#booking";
      }
    });
  }
  // Управление окном калькулятора.
  // The calculator owns its result request: it never writes values into the callback form.
  const calcLeadForm = document.getElementById("calcLeadForm");
  const calcLeadSubmit = document.getElementById("calcLeadSubmit");
  const calcContactSummary = document.getElementById("calcContactSummary");
  const calcBackBtn = document.getElementById("calcBackBtn");
  const calcFormParts = () =>
    document.querySelectorAll(
      "#calcModalTitle, #calcModalSubtitle, .calc-mode-switcher, #calcSelectContainer, .calc-field:not(#calcSelectContainer), .calc-total-block, #calcSubmitBtn",
    );
  const getCalculationData = () => {
    const selectedOption = brickSelect?.options[brickSelect.selectedIndex];
    const quantity = parseFloat(brickQuantity?.value) || 0;
    const rawTotal = totalSum?.innerText || totalSum?.textContent || "0 ₽";
    const piecesMatch = rawTotal.match(/≈?\s*([\d\s]+)\s*шт/i);
    return {
      title: selectedOption?.text || "Выбранный кирпич",
      quantity,
      quantityTitle: isAreaMode ? "Площадь:" : "Количество:",
      quantityValue: `${quantity.toLocaleString("ru-RU")} ${isAreaMode ? "м²" : "шт."}`,
      piecesValue: piecesMatch ? `${piecesMatch[1].trim()} шт.` : "",
      hasPieces: Boolean(piecesMatch),
      totalPrice: rawTotal.split("\n")[0].trim(),
    };
  };
  const toggleCalcContactStep = (show) => {
    calcFormParts().forEach((part) => (part.hidden = show));
    if (calcLeadForm) calcLeadForm.hidden = !show;
  };
  if (calcSubmitBtn)
    calcSubmitBtn.addEventListener("click", (e) => {
      e.preventDefault();
      const data = getCalculationData();
      if (data.quantity <= 0) {
        alert(
          isAreaMode
            ? "Пожалуйста, введите площадь стен."
            : "Пожалуйста, введите количество кирпича.",
        );
        return;
      }
      if (calcContactSummary)
        calcContactSummary.innerHTML = `<strong>${escapeHtml(data.title)}</strong><span>${data.quantityTitle} ${data.quantityValue}</span><b>${data.totalPrice}</b>`;
      toggleCalcContactStep(true);
    });
  if (calcBackBtn)
    calcBackBtn.addEventListener("click", () => toggleCalcContactStep(false));
  if (calcLeadForm && calcLeadSubmit)
    calcLeadForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const data = getCalculationData();
      calcLeadSubmit.disabled = true;
      calcLeadSubmit.textContent = "Отправляем расчёт...";
      try {
        const response = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...data,
            leadType: "calculator",
            name: document.getElementById("calc-client-name")?.value || "",
            phone: document.getElementById("calc-client-phone")?.value || "",
            email: document.getElementById("calc-client-email")?.value || "",
            comment:
              document.getElementById("calc-client-comment")?.value || "",
            consent: document.getElementById("calc-consent")?.checked === true,
          }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success)
          throw new Error(result.error || "Не удалось отправить заявку.");
        calcLeadForm.innerHTML =
          '<div class="calc-success-message"><strong>Расчёт отправлен.</strong><span>Менеджер свяжется с вами в ближайшее время.</span></div>';
      } catch (error) {
        calcLeadSubmit.textContent = "Ошибка. Попробовать ещё раз";
        calcLeadSubmit.disabled = false;
      }
    });

  if (openCalcBtn && calcModal) {
    openCalcBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (selectContainer)
        selectContainer.style.setProperty("display", "block", "important");
      setCalculatorMode(false);
      calcModal.classList.add("active");
      document.body.style.overflow = "hidden";
      setTimeout(() => {
        if (brickQuantity) brickQuantity.focus();
      }, 250);
    });
  }

  // Закрытие по крестику
  if (closeCalc && calcModal) {
    closeCalc.addEventListener("click", (e) => {
      e.preventDefault();
      calcModal.classList.remove("active");
      document.body.style.overflow = "";
    });
  }

  // Закрытие по клику мимо окна на темный фон
  if (calcModal) {
    calcModal.addEventListener("click", function (e) {
      if (e.target === calcModal) {
        calcModal.classList.remove("active");
        document.body.style.overflow = "";
      }
    });
  }

  // Защита от закрытия при клике на само тело калькулятора
  const calcBody = calcModal
    ? calcModal.querySelector(".calc-box-content")
    : null;
  if (calcBody) {
    calcBody.addEventListener("click", function (e) {
      e.stopPropagation();
    });
  }

  // Железобетонное закрытие по кнопке Escape с клавиатуры компьютерщика
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (calcModal) calcModal.classList.remove("active");
      document.body.style.overflow = "";
    }
  });
});

// ======================================================
//   3.ДВИЖОК ПОИСКА И ФИЛЬТРАЦИИ
// ======================================================
document.addEventListener("DOMContentLoaded", () => {
  const searchInput = document.getElementById("catalogSearchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const filterButtons = document.querySelectorAll(".filter-tag-btn");

  function filterCatalog() {
    if (!searchInput) return;

    const searchText = searchInput.value.toLowerCase().trim();
    const activeBtn = document.querySelector(".filter-tag-btn.active");
    let activeCategory = activeBtn
      ? activeBtn.getAttribute("data-target") || "all"
      : "all";

    if (clearSearchBtn) {
      clearSearchBtn.style.display = searchText.length > 0 ? "block" : "none";
    }

    // ВСПЛЫВАЮЩАЯ ПЛИТА С ХАРАКТЕРИСТИКАМИ RECKE ИЗ ВАШЕГО МАКЕТА
    const descBox = document.getElementById("categoryDescBox");
    if (descBox) {
      if (activeCategory.toLowerCase().includes("recke") && searchText === "") {
        // Плита Recke (Остается без изменений)
        descBox.innerHTML = `
                    <h2>КИРПИЧ "RECKE BRICKEREI"</h2>
                    <div class="category-promo-subtitle">Клинкерный кирпич российского производства по новейшим технологиям</div>
                    <div class="category-specs-list">
                        <div class="category-spec-bullet">УТОЛЩЕННАЯ СТЕНКА 20 ММ, С ФАСКОЙ</div>
                        <div class="category-spec-bullet">ЛИЦЕВАЯ ПОВЕРХНОСТЬ ГЛЯНЦЕВАЯ</div>
                        <div class="category-spec-bullet">ПУСТОТНОСТЬ: 34-36%</div>
                        <div class="category-spec-bullet">МАРКА ПРОЧНОСТИ: M175-M200</div>
                        <div class="category-spec-bullet">УДЕЛЬНЫЙ ВЕС: 2,5 КГ</div>
                        <div class="category-spec-bullet">КОЛИЧЕСТВО ШТУК НА ПОДДОНЕ: 480</div>
                        <div class="category-spec-bullet">МОРОЗОСТОЙКОСТЬ: 75 ЦИКЛОВ</div>
                        <div class="category-spec-bullet">ВОДОПОГЛОЩЕНИЕ: 5-6%</div>
                        <div class="category-spec-bullet">КОЭФФИЦИЕНТ ТЕПЛОПРОВОДНОСТИ, ВТ/М: 0,36</div>
                        <div class="category-spec-bullet">ШТУК В КВ. МЕТРЕ ПРИ КЛАДКЕ "1/2 КИРПИЧА": 60</div>
                        <div class="category-spec-bullet">КАЧЕСТВО УПАКОВКИ: РЯДЫ КИРПИЧА В ПОДДОНЕ ПРОЛОЖЕНЫ БУМАГОЙ</div>
                        <div class="category-spec-bullet">СООТВЕТСТВУЕТ ТРЕБОВАНИЯМ: ГОСТ 530-2012</div>
                    </div>
                `;
        descBox.classList.add("active-desc");
      } else if (
        activeCategory.toLowerCase().includes("modformat") &&
        searchText === ""
      ) {
        // Плита Modformat (Остается без изменений)
        descBox.innerHTML = `
                    <h2>КИРПИЧ "MODFORMAT"</h2>
                    <div class="category-promo-subtitle">Утонченный и неповторимый дизайн коллекции лицевого пустотелого кирпича и плитки</div>
                    <div class="category-specs-list">
                        <div class="category-spec-bullet">МЕНЯЕТ ПРЕДСТАВЛЕНИЕ ОБ ЭСТЕТИКЕ, ФОРМЕ И ПРОСТРАНСТВЕ</div>
                        <div class="category-spec-bullet">ВОПЛОЩАЕТ САМЫЕ СМЕЛЫЕ АВТОРСКИЕ ЗАМЫСЛЫ И ТВОРЧЕСКИЕ ЭКСПЕРИМЕНТЫ — В ПОЛНОМ ОБЪЕМЕ</div>
                        <div class="category-spec-bullet">РИГЕЛЬНЫЙ ВЫТЯНУТЫЙ ФОРМАТ 290х85х50 ММ</div>
                        <div class="category-spec-bullet">МАРКА ПРОЧНОСТИ: M150-M175</div>
                        <div class="category-spec-bullet">МОРОЗОСТОЙКОСТЬ: 100 ЦИКЛОВ (F100)</div>
                        <div class="category-spec-bullet">ВОДОПОГЛОЩЕНИЕ: СТРОГО 6-8%</div>
                        <div class="category-spec-bullet">КОЛИЧЕСТВО КИРПИЧЕЙ В ОДНОМ ПОДДОНЕ: 440 ШТ.</div>
                    </div>
                `;
        descBox.classList.add("active-desc");
      } else if (
        (activeCategory.toLowerCase().includes("zhelez") ||
          activeCategory.toLowerCase().includes("железно")) &&
        searchText === ""
      ) {
        // 🔥 НОВАЯ ТРЕТЬЯ ПЛИТА ДЛЯ ЖЕЛЕЗНОГОРСКОГО БРЕНДА!
        descBox.innerHTML = `
                    <h2>КИРПИЧ "ЖЕЛЕЗНОГОРСКИЙ" — МАРКА ПРОЧНОСТИ М300</h2>
                    <div class="category-promo-subtitle">Высокопрочный лицевой кирпич элитной ригельной серии</div>
                    <div class="category-specs-list">
                        <div class="category-spec-bullet">УТОЛЩЕННАЯ СТЕНКА 20 ММ, С ФАСКОЙ</div>
                        <div class="category-spec-bullet">ПУСТОТНОСТЬ КИРПИЧА: 37%</div>
                        <div class="category-spec-bullet">МАРКА ВЫСОКОЙ ПРОЧНОСТИ: M300</div>
                        <div class="category-spec-bullet">УДЕНЫЙ ВЕС ОДНОГО КИРПИЧА: 2,2 КГ</div>
                        <div class="category-spec-bullet">КАЧЕСТВО НАДЕЖНОЙ УПАКОВКИ: РЯДЫ КИРПИЧА В ПОДДОНЕ ПРОЛОЖЕНЫ БУМАГОЙ</div>
                        <div class="category-spec-bullet">КОЛИЧЕСТВО ШТУК НА ОДНОМ ПОДДОНЕ: 480 ШТ/ПОДД ИЛИ 720 ШТ/ПОДД</div>
                        <div class="category-spec-bullet">МОРОЗОСТОЙКОСТЬ ЗАВОДА: 100 ЦИКЛОВ (F100)</div>
                        <div class="category-spec-bullet">КОЭФФИЦИЕНТ ВОДОПОГЛОЩЕНИЯ: 7-8%</div>
                        <div class="category-spec-bullet">КОЭФФИЦИЕНТ ТЕПЛОПРОВОДНОСТИ, ВТ/М: 0,36</div>
                        <div class="category-spec-bullet">ШТУК В КВ. МЕТРЕ ПРИ КЛАДКЕ "1/2 КИРПИЧА": 60 ШТ</div>
                        <div class="category-spec-bullet">СООТВЕТСТВУЕТ ТРЕБОВАНИЯМ: ГОСТ 530-2012</div>
                        <div class="category-spec-bullet">НАЗНАЧЕНИЕ: ДЛЯ НАДЕЖНОЙ ОБЛИЦОВКИ ЗДАНИЙ ЛЮБОЙ ЭТАЖНОСТИ</div>
                    </div>
                `;
        descBox.classList.add("active-desc");
      } else if (
        activeCategory.toLowerCase().includes("oskol") &&
        searchText === ""
      ) {
        // 🔥 ЧЕТВЕРТАЯ ПЛИТА ДЛЯ СТАРООСКОЛЬСКОГО КИРПИЧА!
        descBox.innerHTML = `
                    <h2>ОБЛИЦОВКА "СТАРООСКОЛЬСКИЙ"</h2>
                    <div class="category-promo-subtitle">Высококачественный классический лицевой кирпич с идеальной геометрией</div>
                    <div class="category-specs-list">
                        <div class="category-spec-bullet">УТОЛЩЕННАЯ СТЕНКА 20 ММ, С ФАСКОЙ</div>
                        <div class="category-spec-bullet">ПУСТОТНОСТЬ КИРПИЧА: 36-38%</div>
                        <div class="category-spec-bullet">МАРКА НАДЕЖНОЙ ПРОЧНОСТИ: M175-200</div>
                        <div class="category-spec-bullet">УДЕЛЬНЫЙ ВЕС: 2,2 КГ</div>
                        <div class="category-spec-bullet">КАЧЕСТВО УПАКОВКИ: РЯДЫ КИРПИЧА В ПОДДОНЕ ПРОЛОЖЕНЫ БУМАГОЙ. НА СТЕНКАХ ПОДДОНА ПЛОТНЫЙ КАРТОН</div>
                        <div class="category-spec-bullet">КОЛИЧЕСТВО ШТУК НА ОДНОМ ПОДДОНЕ: 480 ШТ/ПОДД ИЛИ 720 ШТ/ПОДД</div>
                        <div class="category-spec-bullet">МОРОЗОСТОЙКОСТЬ ЗАВОДА: 100 ЦИКЛОВ</div>
                        <div class="category-spec-bullet">КОЭФФИЦИЕНТ ВОДОПОГЛОЩЕНИЯ: 6-7%</div>
                        <div class="category-spec-bullet">КОЭФФИЦИЕНТ ТЕПЛОПРОВОДНОСТИ, ВТ/М: 0,36</div>
                        <div class="category-spec-bullet">ШТУК В КВ. МЕТРЕ ПРИ КЛАДКЕ "1/2 КИРПИЧА": 60</div>
                        <div class="category-spec-bullet">СООТВЕТСТВУЕТ ТРЕБОВАНИЯМ: ГОСТ 530-2012</div>
                        <div class="category-spec-bullet">НАЗНАЧЕНИЕ: ДЛЯ ВЫСОКОКАЧЕСТВЕННОЙ ОБЛИЦОВКИ ФАСАДОВ</div>
                    </div>
                `;
        descBox.classList.add("active-desc");
      } else if (
        activeCategory.toLowerCase().includes("bavar") &&
        searchText === ""
      ) {
        descBox.innerHTML = `
                    <h2>КИРПИЧ "БАВАРСКАЯ КЛАДКА"</h2>
                    <div class="category-promo-subtitle">Кирпичный завод "Пятый Элемент" — премиальный облицовочный флэш-обжиг</div>
                    <div class="category-specs-list">
                        <div class="category-spec-bullet">УТОЛЩЕННАЯ СТЕНКА 20 ММ, С ФАСКОЙ</div>
                        <div class="category-spec-bullet">ЛИЦЕВАЯ ПОВЕРХНОСТЬ: ФЛЭШ ОБЖИГ (РЕДУКЦИОННЫЙ)</div>
                        <div class="category-spec-bullet">ПУСТОТНОСТЬ КИРПИЧА: 30-34%</div>
                        <div class="category-spec-bullet">МАРКА НАДЕЖНОЙ ПРОЧНОСТИ: M200</div>
                        <div class="category-spec-bullet">УДЕЛЬНЫЙ ВЕС ОДНОГО КИРПИЧА: 2,8 КГ</div>
                        <div class="category-spec-bullet">КАЧЕСТВО УПАКОВКИ: РЯДЫ КИРПИЧА В ПОДДОНЕ ПРОЛОЖЕНЫ БУМАГОЙ. НА СТЕНКАХ ПОДДОНА ПЛОТНЫЙ КАРТОН</div>
                        <div class="category-spec-bullet">КОЛИЧЕСТВО ШТУК НА ОДНОМ ПОДДОНЕ: 480 ШТ.</div>
                        <div class="category-spec-bullet">МОРОЗОСТОЙКОСТЬ ЗАВОДА: 100 ЦИКЛОВ</div>
                        <div class="category-spec-bullet">КОЭФФИЦИЕНТ ВОДОПОГЛОЩЕНИЯ: СТРОГО 6,1 - 8,9%</div>
                        <div class="category-spec-bullet">КОЭФФИЦИЕНТ ТЕПЛОПРОВОДНОСТИ, ВТ/М: 0,193</div>
                        <div class="category-spec-bullet">ШТУК В КВ. МЕТРЕ ПРИ КЛАДКЕ "1/2 КИРПИЧА": 60 ШТ.</div>
                        <div class="category-spec-bullet">ПРОДУКЦИЯ ПОЛНОСТЬЮ СООТВЕТСТВУЕТ ТРЕБОВАНИЯМ: ГОСТ 530-2012</div>
                    </div>
                `;
        descBox.classList.add("active-desc");
      } else if (
        activeCategory.toLowerCase().includes("plinfa") &&
        searchText === ""
      ) {
        // 🔥 СЕДЬМАЯ ПЛИТА ДЛЯ БРЕНДА PLINFA РУЧНАЯ ФОРМОВКА!
        descBox.innerHTML = `
                    <h2>КИРПИЧ "PLINFA" РУЧНАЯ ФОРМОВКА</h2>
                    <div class="category-promo-subtitle">PLINFA — российский премиальный бренд, результат коллаборации ведущих игроков кирпичного рынка</div>
                    <div class="category-specs-list">
                        <div class="category-spec-bullet">ФОРМОВКА: ЭЛИТНЫЙ КИРПИЧ РУЧНОЙ РАБОТЫ И ФОРМОВАНИЯ</div>
                        <div class="category-spec-bullet">СТРУКТУРА: В АССОРТИМЕНТЕ ПРЕДСТАВЛЕНЫ ПОЛНОТЕЛЫЕ И ПУСТОТЕЛЫЕ МОДЕЛИ</div>
                        <div class="category-spec-bullet">МАРКА ВЫСОЧАЙШЕЙ ПРОЧНОСТИ: M300 (ВЫДЕРЖИВАЕТ ЛЮБЫЕ НАГРУЗКИ)</div>
                        <div class="category-spec-bullet">МОРОЗОСТОЙКОСТЬ: ОТ 100 ДО 200 ЦИКЛОВ (F100 - F200) ДЛЯ ЛЮБОГО КЛИМАТА</div>
                        <div class="category-spec-bullet">ВОДОПОГЛОЩЕНИЕ: НИЗКОЕ ДЛЯ РУЧНОЙ ФОРМОВКИ (СТРОГО ДО 6-8%)</div>
                        <div class="category-spec-bullet">РАЗНООБРАЗИЕ ФОРМАТОВ: ЕВРОПЕЙСКИЕ РИГЕЛЬНЫЕ СЕРИИ И КЛАССИЧЕСКИЙ ОДИНАРНЫЙ 1 НФ</div>
                        <div class="category-spec-bullet">ИНДИВИДУАЛЬНОСТЬ: КАЖДЫЙ КИРПИЧ ИМЕЕТ СВОЙ НЕПОВТОРИМЫЙ СЛЕД И РЕЛЬЕФ ПОВЕРХНОСТИ</div>
                    </div>
                `;
        descBox.classList.add("active-desc");
      } else if (
        activeCategory.toLowerCase().includes("flash") &&
        searchText === ""
      ) {
        // 🔥 ДЕСЯТАЯ ПЛИТА ДЛЯ КАТЕГОРИИ ФЛЭШ ГРАФИТ!
        descBox.innerHTML = `
                    <h2>КИРПИЧ "ФЛЭШ ГРАФИТ"</h2>
                    <div class="category-promo-subtitle">Выгодное и надёжное решение для облицовки от ведущих застройщиков</div>
                    <div class="category-specs-list">
                        <div class="category-spec-bullet">НАЗНАЧЕНИЕ: ОБЛИЦОВОЧНЫЙ КИРПИЧ</div>
                        <div class="category-spec-bullet">МАРКА ОПТИМАЛЬНОЙ ПРОЧНОСТИ: M150</div>
                        <div class="category-spec-bullet">УДЕЛЬНЫЙ ВЕС ОДНОГО КИРПИЧА: 2,2 КГ</div>
                        <div class="category-spec-bullet">КАЧЕСТВО УПАКОВКИ: КИРПИЧ ПОСТАВЛЯЕТСЯ В НАДЁЖНЫХ ПОДДОНАХ ПО 313 ШТ/ПОДД</div>
                        <div class="category-spec-bullet">ПРОДУКЦИЯ ПОЛНОСТЬЮ СООТВЕТСТВУЕТ ТРЕБОВАНИЯМ: ГОСТ 530-2012</div>
                        <div class="category-spec-bullet">ТЕХНОЛОГИЯ ФЛЭШИНГА: ЕСТЕСТВЕННЫЙ ИГРАЮЩИЙ ГРАДИЕНТ ЦВЕТА БЕЗ ХИМИЧЕСКИХ КРАСИТЕЛЕЙ</div>
                    </div>
                `;
        descBox.classList.add("active-desc");
      } else {
        descBox.classList.remove("active-desc");
        descBox.innerHTML = "";
      }
    }
    // Фильтрация самих карточек кирпичей
    const generatedCards = document.querySelectorAll(".showcase-card");
    generatedCards.forEach((card) => {
      const cardCategory = card.getAttribute("data-category") || "";
      const cardTitle = card.querySelector("h3")
        ? card.querySelector("h3").textContent.toLowerCase()
        : "";
      const cardMeta = card.querySelector(".showcase-meta")
        ? card.querySelector(".showcase-meta").textContent.toLowerCase()
        : "";

      const matchesCategory =
        activeCategory === "all" ||
        cardCategory === activeCategory ||
        activeCategory.toLowerCase().includes(cardCategory.toLowerCase());
      const matchesSearch =
        cardTitle.includes(searchText) || cardMeta.includes(searchText);

      if (searchText === "") {
        if (matchesCategory) {
          card.classList.remove("hidden-brick");
          card.style.setProperty("display", "flex", "important");
        } else {
          card.classList.add("hidden-brick");
          card.style.setProperty("display", "none", "important");
        }
      } else {
        if (matchesCategory && matchesSearch) {
          card.classList.remove("hidden-brick");
          card.style.setProperty("display", "flex", "important");
        } else {
          card.classList.add("hidden-brick");
          card.style.setProperty("display", "none", "important");
        }
      }
    });
  }

  // НАВЕШИВАЕМ ОБРАБОТЧИКИ НА ПОИСК И КНОПКИ (СТРОГО ОДИН РАЗ)
  if (searchInput) {
    searchInput.addEventListener("input", filterCatalog);
  }

  if (filterButtons.length > 0) {
    filterButtons.forEach((button) => {
      button.addEventListener("click", function (e) {
        e.preventDefault();
        filterButtons.forEach((btn) => btn.classList.remove("active"));
        this.classList.add("active");
        filterCatalog();
      });
    });
  }

  const catalogParams = new URLSearchParams(window.location.search);
  const requestedFilter = catalogParams.get("filter");
  const requestedSearch = catalogParams.get("search");

  if (requestedFilter) {
    const filterButton = document.querySelector(
      `.filter-tag-btn[data-target="${requestedFilter}"]`,
    );
    if (filterButton) filterButton.click();
  }

  if (requestedSearch && searchInput) {
    searchInput.value = requestedSearch;
    filterCatalog();
  }

  if (clearSearchBtn && searchInput) {
    clearSearchBtn.addEventListener("click", () => {
      searchInput.value = "";
      filterCatalog();
      searchInput.focus();
    });
  }
});

// ==========================================================================
// Отправка заявки.
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
  if (document.body.classList.contains("shop-home")) return;

  document.body.classList.add("unified-page");
  document.querySelector("body > header")?.remove();
  document
    .querySelectorAll(".main-footer")
    .forEach((footer) => footer.remove());

  const sharedHeader = document.createElement("header");
  sharedHeader.className = "site-unified-header";
  sharedHeader.innerHTML = /* html */ `
    <a href="index.html" class="site-unified-logo" aria-label="Центр Кирпича — главная">
      <img src="img/logo-icon.webp" alt="">
      <span>
        ЦЕНТР
        <br>
        <strong>
          КИРПИЧА
        </strong>
      </span>
    </a>
    <nav class="site-unified-nav" aria-label="Основная навигация">
      <a href="catalog.html">
        Каталог
      </a>
      <a href="production.html">
        Производители
      </a>
      <a href="objects.html">
        Наши проекты
      </a>
      <a href="info.html">
        Покупателям
      </a>
      <a href="about.html">
        О компании
      </a>
      <a href="contacts.html">
        Контакты
      </a>
    </nav>
    <a class="site-unified-phone" href="tel:+73952707087">
      ☎&nbsp; +7 (3952) 707-087
    </a>
    <button class="site-unified-burger" type="button" aria-label="Открыть меню" aria-expanded="false">
      <i>
      </i>
      <i>
      </i>
      <i>
      </i>
    </button>
  `;
  document.body.prepend(sharedHeader);
  const syncSharedHeader = () =>
    sharedHeader.classList.toggle("is-scrolled", window.scrollY > 8);
  syncSharedHeader();
  window.addEventListener("scroll", syncSharedHeader, { passive: true });

  const sharedBurger = sharedHeader.querySelector(".site-unified-burger");
  sharedBurger.addEventListener("click", () => {
    const isOpen = sharedHeader.classList.toggle("is-menu-open");
    sharedBurger.setAttribute("aria-expanded", String(isOpen));
  });

  const sharedRequest = document.createElement("section");
  sharedRequest.className = "unified-contact-request";
  sharedRequest.innerHTML = /* html */ `
    <div>
      <h2>
        Нужна помощь в выборе или остались вопросы?
      </h2>
      <p>
        Перезвоним вам в течение 15 минут.
      </p>
    </div>
    <form id="lead-main-form" class="unified-contact-form">
      <input type="hidden" id="lead-brick-select" value="Не выбран">
      <input type="text" id="lead-client-name" placeholder="Имя" required>
      <input type="tel" id="lead-client-phone" placeholder="Телефон*" required>
      <input type="text" id="lead-client-comment" placeholder="Комментарий">
      <label class="lead-consent">
        <input type="checkbox" id="lead-consent" required>
        <span>
          Согласен на обработку персональных данных
        </span>
      </label>
      <button type="submit" id="lead-submit-btn" class="booking-submit">
        Перезвоните мне
      </button>
    </form>
  `;

  const sharedFooter = document.createElement("footer");
  sharedFooter.className = "site-unified-footer";
  sharedFooter.innerHTML = /* html */ `
    <div class="site-footer-grid">
      <div>
        <a href="catalog.html?search=облицовочный">
          Облицовочный кирпич
        </a>
        <a href="catalog.html?search=клинкер">
          Клинкерный кирпич
        </a>
        <a href="catalog.html?filter=plinfa">
          Кирпич ручной формовки
        </a>
        <a href="catalog.html?search=ригельный">
          Ригельный кирпич
        </a>
        <a href="catalog.html?search=керамические%20блоки">
          Керамические блоки
        </a>
      </div>
      <div>
        <a href="about.html">
          О компании
        </a>
        <a href="production.html">
          Производители
        </a>
        <a href="objects.html">
          Наши проекты
        </a>
        <a href="gallery.html">
          Фотографии объектов
        </a>
        <a href="videos.html">
          Видео компании
        </a>
      </div>
      <div>
        <a href="info.html#payment-delivery">
          Оплата и доставка
        </a>
        <a href="info.html#how-we-work">
          Как мы работаем
        </a>
        <a href="catalog.html">
          Прайс-лист
        </a>
        <a href="info.html#faq">
          Вопросы и ответы
        </a>
        <a href="contacts.html">
          Контакты
        </a>
      </div>
      <div>
        <a href="tel:+73952707087">
          +7 (3952) 707-087
        </a>
        <a href="mailto:inna@centrk.ru">
          inna@centrk.ru
        </a>
        <p>
          Шоу-рум: ул. Набережная Иркута, 21, Иркутск
        </p>
        <p>
          Пн–Пт: 9:00–18:00
          <br>
          Сб–Вс: выходной
        </p>
      </div>
    </div>
    <div class="site-footer-bottom">
      <a href="index.html" class="site-footer-brand">
        <img src="img/logo-icon.webp" alt="">
        <span>
          ЦЕНТР
          <br>
          <strong>
            КИРПИЧА
          </strong>
        </span>
      </a>
      <span>
        © 2026 Центр Кирпича. Все права защищены.
      </span>
      <div class="site-footer-payments" aria-label="Принимаем к оплате: МИР, Visa и Mastercard">
        <img class="payment-mark payment-mark--mir" src="img/payment-mir.svg" alt="МИР">
        <span class="payment-mark payment-mark--visa" aria-label="Visa">VISA</span>
        <span class="payment-mark payment-mark--mastercard" aria-label="Mastercard">
          <i aria-hidden="true"></i><i aria-hidden="true"></i><b>mastercard</b>
        </span>
      </div>
    </div>
  `;
  document.body.append(sharedRequest, sharedFooter);
});

document.addEventListener("DOMContentLoaded", () => {
  const leadForm = document.getElementById("lead-main-form");
  const leadSubmitBtn = document.getElementById("lead-submit-btn");

  if (leadForm && leadSubmitBtn) {
    leadForm.addEventListener("submit", function (e) {
      e.preventDefault();

      leadSubmitBtn.textContent = "ОТПРАВЛЯЮ ЗАЯВКУ...";
      leadSubmitBtn.disabled = true;

      // Сбор данных из твоих 4 строчек чека
      const brickName =
        document.getElementById("lead-brick-select")?.value || "Не выбран";
      const quantityTitle =
        document.getElementById("lead-quantity-title")?.textContent || "Объем:";
      const quantityValue =
        document.getElementById("lead-quantity-value")?.textContent || "0";
      const pcsValue =
        document.getElementById("lead-pcs-value")?.textContent || "0";
      const totalPrice =
        document.getElementById("lead-final-price")?.textContent || "0 ₽";

      // Сбор контактов (ФИО и телефон берутся строго из твоей формы по порядку)
      const clientName =
        document.getElementById("lead-client-name")?.value || "Не указано";
      const clientPhone =
        document.getElementById("lead-client-phone")?.value || "Не указано";
      const clientComment =
        document.getElementById("lead-client-comment")?.value || "";

      // Проверяем, горела ли строчка штук на экране
      const pcsBlock = document.getElementById("lead-pcs-display");
      const isPcsActive =
        pcsBlock && pcsBlock.classList.contains("active") ? "true" : "false";

      // Отправляем заявку в Node.js API.
      fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brick: brickName,
          quantityTitle,
          quantityValue,
          piecesValue: pcsValue,
          hasPieces: isPcsActive === "true",
          totalPrice,
          name: clientName,
          phone: clientPhone,
          comment: clientComment,
          leadType: "callback",
          consent: document.getElementById("lead-consent")?.checked === true,
        }),
      })
        .then(async (response) => {
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.success)
            throw new Error(result.error || "Ошибка отправки");
          return result;
        })
        .then(() => {
          // 1. Кнопка выдает короткий текст успеха, который идеально влезает!
          leadSubmitBtn.textContent = "ЗАЯВКА ОТПРАВЛЕНА! ✓";
          leadSubmitBtn.style.backgroundColor = "#151515";
          leadForm.reset(); // Вычищаем поля ФИО и телефона

          // 2. 🔥 ВСПЛЫВАЮЩАЯ МАГИЯ: Находим наше окно успеха и плавно зажигаем его на экране!
          const successModal = document.getElementById("premium-success-modal");
          if (successModal) {
            successModal.classList.add("active");

            // 3. АВТОМАТИКА: Ровно через 4.5 секунды окно само бесследно исчезнет с экрана
            setTimeout(() => {
              successModal.classList.remove("active");
            }, 4500);
          }
        })
        .catch((error) => {
          // Если на сервере сбой
          leadSubmitBtn.textContent = "ОШИБКА. ПОПРОБОВАТЬ ЕЩЁ РАЗ";
          leadSubmitBtn.style.backgroundColor = "#151515";
          leadSubmitBtn.disabled = false;
        })
        .finally(() => {
          // Через 5 секунд возвращаем кнопке исходный премиальный вид
          setTimeout(() => {
            leadSubmitBtn.textContent = "ПЕРЕЗВОНИТЕ МНЕ";
            leadSubmitBtn.style.backgroundColor = "";
            leadSubmitBtn.disabled = false;
          }, 5000);
        });
    });
  }
});

// ==========================================================================
// 🍔ЗАПУСК БУРГЕРА
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
  const burgerBtn = document.querySelector(".burger-menu-btn");
  const navMenu = document.querySelector(".header-nav-menu");

  if (burgerBtn && navMenu) {
    burgerBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      navMenu.classList.toggle("active");
    });

    document.addEventListener("click", function (e) {
      if (!navMenu.contains(e.target) && !burgerBtn.contains(e.target)) {
        navMenu.classList.remove("active");
      }
    });

    navMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navMenu.classList.remove("active");
      });
    });
  }
});

// ==========================================================================
// 🧱 АВТОМАТИЧЕСКИЙ ВЫВОД КАТАЛОГА ИЗ PRODUCTS.JSON
// ==========================================================================
function renderSingleProductPage() {
  const prodTitle = document.getElementById("prodTitle");
  if (!prodTitle) return; // Безопасный выход, если мы не на этой странице
  const productLeadTrigger = document.getElementById("product-lead-trigger");
  if (productLeadTrigger) {
    productLeadTrigger.style.pointerEvents = "none";
    productLeadTrigger.style.opacity = "0.5";
    productLeadTrigger.setAttribute("aria-disabled", "true");
  }

  const urlParams = new URLSearchParams(window.location.search);
  const productId = parseInt(urlParams.get("id"));

  if (isNaN(productId)) return;

  // Читаем наш чистый 1С-файл данных
  fetchProducts()
    .then((bricksData) => {
      const currentProduct = bricksData.find((item) => item.id === productId);

      if (!currentProduct) {
        prodTitle.textContent = "Товар не найден";
        return;
      }

      if (currentProduct) {
        const prodStock = document.getElementById("prodStock");
        if (prodStock) {
          if (currentProduct.stock > 0) {
            prodStock.textContent = `${currentProduct.stock.toLocaleString("ru-RU")} шт.`;
            prodStock.classList.add("in-stock");
          } else {
            prodStock.textContent = "Под заказ (завод)";
            prodStock.classList.add("out-of-stock");
          }
        }
        document.getElementById("prodMeta").textContent = currentProduct.meta;
        document.getElementById("prodTitle").textContent = currentProduct.title;
        document.getElementById("prodDesc").textContent =
          currentProduct.description ||
          currentProduct.desc ||
          "Подробности о товаре уточняйте у менеджера.";
        document.getElementById("prodSize").textContent = currentProduct.size;
        document.getElementById("prodFormat").textContent =
          currentProduct.format;
        document.getElementById("prodFrost").textContent = currentProduct.frost;
        document.getElementById("prodWater").textContent = currentProduct.water;
        document.getElementById("prodSurface").textContent =
          currentProduct.surface;

        const prodPrice = document.getElementById("prodPrice");
        if (prodPrice)
          prodPrice.textContent = `${currentProduct.price.toLocaleString("ru-RU", { minimumFractionDigits: 2 })} ₽/ШТ.`;

        const imgElement = document.getElementById("prodImg");
        if (imgElement && currentProduct.img) {
          imgElement.src = currentProduct.img;
          imgElement.alt = currentProduct.title;
          imgElement.style.display = "block";
        }

        document.title = currentProduct.title + " | Центр Кирпича";
        const canonicalUrl = `https://centrk.ru/product.html?id=${encodeURIComponent(currentProduct.id)}`;
        const productImage = new URL(
          currentProduct.img || "/img/hero-slide-1.webp",
          window.location.origin,
        ).href;
        const productDescription =
          currentProduct.description ||
          currentProduct.desc ||
          "Характеристики, цена и наличие уточняйте у менеджера.";
        document
          .getElementById("pageCanonical")
          ?.setAttribute("href", canonicalUrl);
        document
          .getElementById("ogTitle")
          ?.setAttribute("content", `${currentProduct.title} | Центр Кирпича`);
        document
          .getElementById("ogDescription")
          ?.setAttribute("content", productDescription);
        document.getElementById("ogUrl")?.setAttribute("content", canonicalUrl);
        document
          .getElementById("ogImage")
          ?.setAttribute("content", productImage);

        let productSchema = document.getElementById("productSchema");
        if (!productSchema) {
          productSchema = document.createElement("script");
          productSchema.type = "application/ld+json";
          productSchema.id = "productSchema";
          document.head.append(productSchema);
        }
        productSchema.textContent = JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Product",
          name: currentProduct.title,
          description: productDescription,
          image: productImage,
          sku: currentProduct.sku || String(currentProduct.id),
          offers: {
            "@type": "Offer",
            priceCurrency: "RUB",
            price: Number(currentProduct.price).toFixed(2),
            availability:
              currentProduct.stock > 0
                ? "https://schema.org/InStock"
                : "https://schema.org/PreOrder",
            url: canonicalUrl,
          },
        }).replace(/</g, "\\u003c");
        if (productLeadTrigger) {
          productLeadTrigger.style.pointerEvents = "";
          productLeadTrigger.style.opacity = "";
          productLeadTrigger.removeAttribute("aria-disabled");
        }

        const overlay = document.getElementById("productPageOverlay");
        if (overlay) {
          overlay.addEventListener("click", (e) => {
            if (e.target === overlay) {
              closeProductOverlay();
            }
          });

          // 2. Крестик закрытия
          const closeBtn = document.getElementById("productCloseBtn");
          if (closeBtn) {
            closeBtn.addEventListener("click", closeProductOverlay);
          }

          // 3. Закрытие по Escape
          document.addEventListener("keydown", function escHandler(e) {
            if (e.key === "Escape") {
              document.removeEventListener("keydown", escHandler);
              closeProductOverlay();
            }
          });
        }
      }
    })
    .catch((error) => {
      console.error("Ошибка рендеринга страницы:", error);
      prodTitle.textContent =
        "Не удалось загрузить товар. Попробуйте обновить страницу.";
    });
}

function closeProductOverlay() {
  window.location.href = "catalog.html";
}

// 4. 🔥 ДАТЧИК СТРЕЛОЧКИ НАВЕРХ (Плавное появление при скролле и мягкий подъем)
function initScrollUpButton() {
  let scrollBtn = document.getElementById("scrollUpBtn");
  if (!scrollBtn) {
    scrollBtn = document.createElement("button");
    scrollBtn.id = "scrollUpBtn";
    scrollBtn.className = "scroll-up-btn";
    scrollBtn.type = "button";
    scrollBtn.setAttribute("aria-label", "Наверх страницы");
    scrollBtn.textContent = "↑";
    document.body.append(scrollBtn);
  }

  if (scrollBtn.dataset.initialized === "true") return;
  scrollBtn.dataset.initialized = "true";

  const syncScrollButton = () => {
    const isVisible = window.scrollY > 300;
    scrollBtn.style.opacity = isVisible ? "1" : "0";
    scrollBtn.style.visibility = isVisible ? "visible" : "hidden";
    scrollBtn.style.transform = isVisible ? "scale(1)" : "scale(0.8)";
  };
  window.addEventListener("scroll", syncScrollButton, { passive: true });
  syncScrollButton();

  window.addEventListener("scroll", () => {
    if (window.scrollY > 300) {
      scrollBtn.classList.add("visible"); // Показываем стрелочку
    } else {
      scrollBtn.classList.remove("visible"); // Прячем стрелочку
    }
  });

  scrollBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" }); // Мягкий Pro-подъем вверх!
  });
}

// Запускаем всю инженерию в общем загрузчике
document.addEventListener("DOMContentLoaded", () => {
  renderSingleProductPage();
  initScrollUpButton();
});

// ==========================================================================
//  ВЫВОД ВИТРИНЫНА ГЛАВНОЙ СТРАНИЦЕ
// ==========================================================================
function renderMainPageShowcase() {
  const hitsContainer = document.getElementById("hitsRenderBox");
  const newContainer = document.getElementById("newRenderBox");
  if (!hitsContainer || !newContainer) return;

  const productSelections = {
    hits: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    new: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
  };

  const createCard = (product, badge) => `
        <a href="product.html?id=${Number(product.id)}" class="store-product-card">
            <span class="store-product-badge">${badge}</span>
            <img src="${escapeHtml(product.img)}" alt="${escapeHtml(product.title)}" loading="lazy">
            <div class="store-product-info">
                <div><span>${escapeHtml(product.meta)}</span><em>${product.stock > 0 ? "В наличии" : "Под заказ"}</em></div>
                <h3>${escapeHtml(product.title)}</h3>
                <div class="store-product-price"><small>Цена шт</small><strong>${formatMoney(Number(product.price))}</strong></div>
            </div>
        </a>`;

  fetchProducts()
    .then((products) => {
      const byId = new Map(products.map((product) => [product.id, product]));
      hitsContainer.innerHTML = productSelections.hits
        .map((id) => byId.get(id))
        .filter(Boolean)
        .map((product) => createCard(product, "Хит продаж"))
        .join("");
      newContainer.innerHTML = productSelections.new
        .map((id) => byId.get(id))
        .filter(Boolean)
        .map((product) => createCard(product, "Новинка"))
        .join("");

      [
        ["hits", hitsContainer],
        ["new", newContainer],
      ].forEach(([name, track]) => {
        let offset = 0;
        const move = (direction) => {
          const card = track.querySelector(".store-product-card");
          const step = (card?.getBoundingClientRect().width || 0) + 24;
          const maxOffset = Math.max(
            0,
            track.scrollWidth - track.parentElement.clientWidth,
          );
          offset = Math.max(0, Math.min(maxOffset, offset + direction * step));
          track.style.transform = `translateX(-${offset}px)`;
        };
        document
          .getElementById(`${name}Prev`)
          ?.addEventListener("click", () => move(-1));
        document
          .getElementById(`${name}Next`)
          ?.addEventListener("click", () => move(1));
      });
    })
    .catch((error) => {
      console.error("Ошибка рендеринга безопасной витрины:", error);
      hitsContainer.textContent =
        "Не удалось загрузить витрину. Обновите страницу позже.";
    });
}

// Запускаем безопасный рендер при загрузке главной страницы
document.addEventListener("DOMContentLoaded", () => {
  if (!window.location.href.includes("catalog.html")) {
    renderMainPageShowcase();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  const header = document.getElementById("referenceHeader");
  const railMenuButton = document.getElementById("referenceMenuTrigger");
  const mobileMenuButton = document.getElementById(
    "mobileReferenceMenuTrigger",
  );
  const railQuickMenu = document.getElementById("railQuickMenu");
  const railSearchTrigger = document.getElementById("railSearchTrigger");
  const railSearchDialog = document.getElementById("railSearchDialog");
  const railSearchInput = document.getElementById("railSearchInput");
  const railSearchResults = document.getElementById("railSearchResults");

  if (header) {
    const updateHeader = () =>
      header.classList.toggle("is-scrolled", window.scrollY > 40);
    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });
  }

  const setRailPanelState = (panel, isOpen) => {
    panel?.classList.toggle("is-open", isOpen);
    panel?.setAttribute("aria-hidden", String(!isOpen));
    railMenuButton?.setAttribute(
      "aria-expanded",
      String(panel === railQuickMenu && isOpen),
    );
  };

  railMenuButton?.addEventListener("click", () => {
    const isOpen = !railQuickMenu?.classList.contains("is-open");
    setRailPanelState(railSearchDialog, false);
    setRailPanelState(railQuickMenu, isOpen);
  });

  mobileMenuButton?.addEventListener("click", () => {
    const isOpen = header?.classList.toggle("mobile-nav-is-open") ?? false;
    mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
  });

  railSearchTrigger?.addEventListener("click", () => {
    setRailPanelState(railQuickMenu, false);
    setRailPanelState(railSearchDialog, true);
    window.setTimeout(() => railSearchInput?.focus(), 50);
  });

  document.querySelectorAll(".rail-panel-close").forEach((button) =>
    button.addEventListener("click", () => {
      setRailPanelState(railQuickMenu, false);
      setRailPanelState(railSearchDialog, false);
    }),
  );

  railSearchDialog?.addEventListener("click", (event) => {
    if (event.target === railSearchDialog)
      setRailPanelState(railSearchDialog, false);
  });

  let railProducts = null;
  railSearchInput?.addEventListener("input", async () => {
    const query = railSearchInput.value.trim().toLowerCase();
    if (!query) {
      railSearchResults.textContent = "Начните вводить название товара.";
      return;
    }
    railSearchResults.textContent = "Ищем товары…";
    try {
      railProducts ||= await fetchProducts();
      const found = railProducts
        .filter((product) =>
          `${product.name || ""} ${product.category || ""} ${product.type || ""}`
            .toLowerCase()
            .includes(query),
        )
        .slice(0, 6);
      railSearchResults.innerHTML = found.length
        ? found
            .map(
              (product) =>
                `<a href="product.html?id=${encodeURIComponent(product.id)}"><strong>${escapeHtml(product.name || "Товар")}</strong><span>${formatMoney(product.price || 0)}</span></a>`,
            )
            .join("")
        : "Ничего не найдено. Попробуйте другое название.";
    } catch {
      railSearchResults.textContent =
        "Не удалось выполнить поиск. Откройте каталог.";
    }
  });

  const gallery = document.getElementById("heroGallery");
  if (!gallery) return;

  const slides = Array.from(gallery.querySelectorAll(".hero-slide"));
  const dots = Array.from(gallery.querySelectorAll(".hero-dots button"));
  let activeSlide = 0;
  let autoplayId;
  const showSlide = (index) => {
    activeSlide = (index + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) =>
      slide.classList.toggle("active", slideIndex === activeSlide),
    );
    dots.forEach((dot, dotIndex) =>
      dot.classList.toggle("active", dotIndex === activeSlide),
    );
  };
  const startAutoplay = () => {
    clearInterval(autoplayId);
    autoplayId = setInterval(() => showSlide(activeSlide + 1), 6000);
  };

  gallery.querySelector(".hero-arrow-prev")?.addEventListener("click", () => {
    showSlide(activeSlide - 1);
    startAutoplay();
  });
  gallery.querySelector(".hero-arrow-next")?.addEventListener("click", () => {
    showSlide(activeSlide + 1);
    startAutoplay();
  });
  dots.forEach((dot, index) =>
    dot.addEventListener("click", () => {
      showSlide(index);
      startAutoplay();
    }),
  );
  gallery.addEventListener("mouseenter", () => clearInterval(autoplayId));
  gallery.addEventListener("mouseleave", startAutoplay);
  startAutoplay();

  const partnerSlider = document.getElementById("partnerSlider");
  if (partnerSlider) {
    let partnerOffset = 0;
    const movePartners = (direction) => {
      const cardWidth =
        partnerSlider.firstElementChild?.getBoundingClientRect().width || 0;
      const step = cardWidth + 20;
      const maxOffset = Math.max(
        0,
        partnerSlider.scrollWidth - partnerSlider.parentElement.clientWidth,
      );
      partnerOffset = Math.max(
        0,
        Math.min(maxOffset, partnerOffset + direction * step),
      );
      partnerSlider.style.transform = `translateX(-${partnerOffset}px)`;
    };
    document
      .getElementById("partnerPrev")
      ?.addEventListener("click", () => movePartners(-1));
    document
      .getElementById("partnerNext")
      ?.addEventListener("click", () => movePartners(1));
  }

  const projectsTrack = document.getElementById("projectsGalleryTrack");
  if (projectsTrack) {
    let projectIndex = 0;
    const projectSlides = Array.from(projectsTrack.children);
    const showProject = (index) => {
      projectIndex = (index + projectSlides.length) % projectSlides.length;
      const projectWidth = projectSlides[0]?.getBoundingClientRect().width || 0;
      projectsTrack.style.transform = `translateX(-${projectIndex * (projectWidth + 16)}px)`;
    };
    document
      .getElementById("projectPrev")
      ?.addEventListener("click", () => showProject(projectIndex - 1));
    document
      .getElementById("projectNext")
      ?.addEventListener("click", () => showProject(projectIndex + 1));
  }

  const videoTrack = document.getElementById("videoGalleryTrack");
  if (videoTrack) {
    let videoIndex = 0;
    const videos = Array.from(videoTrack.children);
    const showVideos = (index) => {
      videoIndex = (index + videos.length) % videos.length;
      const videoWidth = videos[0]?.getBoundingClientRect().width || 0;
      videoTrack.style.transform = `translateX(-${videoIndex * (videoWidth + 16)}px)`;
    };
    document
      .getElementById("videoPrev")
      ?.addEventListener("click", () => showVideos(videoIndex - 1));
    document
      .getElementById("videoNext")
      ?.addEventListener("click", () => showVideos(videoIndex + 1));

    const homeVideoModal = document.getElementById("videoHomeModal");
    const homeVideoEmbed = document.getElementById("videoHomeEmbed");
    const homeVideoCards = Array.from(
      videoTrack.querySelectorAll(".video-home-card"),
    );
    let homeVideoIndex = 0;
    let homeVideoScrollY = 0;

    const lockHomeVideoScroll = () => {
      homeVideoScrollY = window.scrollY;
      document.documentElement.classList.add("video-modal-open");
      document.body.classList.add("video-modal-open");
      document.body.style.setProperty(
        "--video-modal-scroll-y",
        `-${homeVideoScrollY}px`,
      );
    };

    const unlockHomeVideoScroll = () => {
      document.documentElement.classList.remove("video-modal-open");
      document.body.classList.remove("video-modal-open");
      document.body.style.removeProperty("--video-modal-scroll-y");
      window.scrollTo(0, homeVideoScrollY);
    };

    const showHomeVideo = (index) => {
      if (!homeVideoCards.length || !homeVideoEmbed) return;
      homeVideoIndex = (index + homeVideoCards.length) % homeVideoCards.length;
      const source = homeVideoCards[homeVideoIndex].dataset.videoEmbed;
      homeVideoEmbed.src = `${source}&autoplay=1`;
    };

    const closeHomeVideo = () => {
      if (!homeVideoModal) return;
      homeVideoEmbed?.removeAttribute("src");
      homeVideoModal.hidden = true;
      homeVideoModal.setAttribute("aria-hidden", "true");
      unlockHomeVideoScroll();
    };

    if (homeVideoModal && homeVideoCards.length) {
      homeVideoCards.forEach((card, index) => {
        card.addEventListener("click", (event) => {
          event.preventDefault();
          showHomeVideo(index);
          homeVideoModal.hidden = false;
          homeVideoModal.setAttribute("aria-hidden", "false");
          lockHomeVideoScroll();
        });
      });
      homeVideoModal
        .querySelector(".video-modal-close")
        ?.addEventListener("click", closeHomeVideo);
      homeVideoModal
        .querySelector(".video-modal-prev")
        ?.addEventListener("click", () => showHomeVideo(homeVideoIndex - 1));
      homeVideoModal
        .querySelector(".video-modal-next")
        ?.addEventListener("click", () => showHomeVideo(homeVideoIndex + 1));
      homeVideoModal.addEventListener("click", (event) => {
        if (event.target === homeVideoModal) closeHomeVideo();
      });
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !homeVideoModal.hidden) {
          closeHomeVideo();
        }
      });
    }
  }

  const photoLightbox = document.getElementById("photoLightbox");
  if (photoLightbox && !window.__nativeGalleryLightbox) {
    const lightboxImage = document.getElementById("photoLightboxImage");
    const lightboxTitle = document.getElementById("photoLightboxTitle");
    const lightboxDescription = document.getElementById(
      "photoLightboxDescription",
    );
    const lightboxThumbnails = document.getElementById(
      "photoLightboxThumbnails",
    );
    const galleryFallbackImages = [
      "img/project-brick-house.webp",
      "img/object-2.webp",
      "img/project-clinker-cottage.webp",
      "img/hero-country-house.webp",
      "img/object-highrise.webp",
      "img/1.webp",
      "img/2.webp",
    ];
    let lightboxImages = [];
    let lightboxIndex = 0;

    const showLightboxImage = (index) => {
      if (!lightboxImages.length) return;
      lightboxIndex = (index + lightboxImages.length) % lightboxImages.length;
      if (lightboxImage) lightboxImage.src = lightboxImages[lightboxIndex];
      lightboxThumbnails?.querySelectorAll("button").forEach((thumbnail, itemIndex) => {
        thumbnail.classList.toggle("is-active", itemIndex === lightboxIndex);
      });
    };

    const renderThumbnails = () => {
      if (!lightboxThumbnails) return;
      lightboxThumbnails.innerHTML = "";
      lightboxImages.forEach((imageSource, index) => {
        const thumbnail = document.createElement("button");
        thumbnail.type = "button";
        thumbnail.setAttribute("aria-label", `Фото ${index + 1}`);
        thumbnail.innerHTML = `<img src="${imageSource}" alt="">`;
        thumbnail.addEventListener("click", () => showLightboxImage(index));
        lightboxThumbnails.append(thumbnail);
      });
    };
    const closeLightbox = () => {
      photoLightbox.hidden = true;
      document.body.classList.remove("modal-open");
      if (lightboxImage) lightboxImage.src = "";
    };

    document.querySelectorAll("[data-gallery-image]").forEach((button) => {
      button.addEventListener("click", () => {
        const primaryImage = button.dataset.galleryImage || "";
        lightboxImages = button.dataset.galleryImages
          ? button.dataset.galleryImages
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean)
          : [
              primaryImage,
              ...galleryFallbackImages.filter((image) => image !== primaryImage),
            ].slice(0, 6);
        if (lightboxImage) {
          lightboxImage.src = button.dataset.galleryImage || "";
          lightboxImage.alt = button.dataset.galleryTitle || "Фотография объекта";
        }
        if (lightboxTitle) lightboxTitle.textContent = button.dataset.galleryTitle || "";
        if (lightboxDescription) {
          lightboxDescription.textContent = button.dataset.galleryDescription || "";
        }
        renderThumbnails();
        showLightboxImage(0);
        photoLightbox.hidden = false;
        document.body.classList.add("modal-open");
        photoLightbox.querySelector(".photo-lightbox-close")?.focus();
      });
    });

    photoLightbox
      .querySelector(".photo-lightbox-close")
      ?.addEventListener("click", closeLightbox);
    photoLightbox
      .querySelector(".photo-lightbox-prev")
      ?.addEventListener("click", () => showLightboxImage(lightboxIndex - 1));
    photoLightbox
      .querySelector(".photo-lightbox-next")
      ?.addEventListener("click", () => showLightboxImage(lightboxIndex + 1));
    photoLightbox.addEventListener("click", (event) => {
      if (event.target === photoLightbox) closeLightbox();
    });
    document.addEventListener("keydown", (event) => {
      if (photoLightbox.hidden) return;
      if (event.key === "Escape") closeLightbox();
      if (event.key === "ArrowLeft") showLightboxImage(lightboxIndex - 1);
      if (event.key === "ArrowRight") showLightboxImage(lightboxIndex + 1);
    });
  }

  const footers = document.querySelectorAll(".main-footer, .site-unified-footer");
  if (
    footers.length &&
    "IntersectionObserver" in window &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    footers.forEach((footer) => {
      footer.classList.add("footer-reveal-ready");
      const footerObserver = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          footer.classList.add("footer-is-visible");
          footerObserver.disconnect();
        },
        { threshold: 0.12 },
      );
      footerObserver.observe(footer);
    });
  }
});
