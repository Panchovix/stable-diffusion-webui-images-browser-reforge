let image_browser_state = "free"
let image_browser_webui_ready = false
let image_browser_started = false
let image_browser_console_log = ""
let image_browser_debug = false
let image_browser_img_show_in_progress = false
let image_browser_raf_pending = false
const image_browser_tooltip_cache = {}

function image_browser_delay(ms){return new Promise(resolve => setTimeout(resolve, ms))}

function image_browser_grid_items(root) {
    if (!root) return []
    let items = root.querySelectorAll(".grid-wrap .thumbnail-item")
    if (!items || items.length === 0) {
        items = root.querySelectorAll(".thumbnail-item.thumbnail-lg")
    }
    if (!items || items.length === 0) {
        items = root.querySelectorAll(".thumbnail-item:not(.thumbnail-small)")
    }
    return items
}

function image_browser_preview_close_btn(root) {
    if (!root) return null
    return (
        root.querySelector(".preview .icon-buttons > .icon-button:last-child button:last-of-type") ||
        root.querySelector(".preview .icon-buttons .icon-button:last-child button") ||
        root.querySelector("button[aria-label='Clear'], button[aria-label='Close']")
    )
}

function image_browser_get_tab_nav(root) {
    const scope = root || gradioApp()
    if (!scope) return null
    return (
        scope.querySelector(":scope > .tab-wrapper > [role='tablist']") ||
        scope.querySelector(":scope > .tab-nav") ||
        scope.querySelector(".tab-wrapper > [role='tablist']") ||
        scope.querySelector(".tab-nav")
    )
}

function image_browser_is_tab_selected(btn) {
    return !!btn && (btn.classList.contains("selected") || btn.getAttribute("aria-selected") === "true")
}

function image_browser_is_panel_visible(el) {
    if (!el) return false
    if (el.style.display === "block") return true
    if (el.style.display === "none") return false
    const panel = el.closest('[role="tabpanel"], .tabitem')
    if (panel) {
        if (panel.style.display === "none" || panel.hasAttribute("hidden")) return false
        if (getComputedStyle(panel).display === "none") return false
    }
    return getComputedStyle(el).display !== "none"
}

onUiLoaded(() => {
    image_browser_start_it_up()
    if (typeof onElementMounted === "function") {
        onElementMounted("#image_browser_tabs_container", () => image_browser_start_it_up())
    }
})

async function image_browser_wait_for_webui() { 
    if (image_browser_debug) console.log("image_browser_wait_for_webui:start")
    await image_browser_delay(500)
    let sd_model = gradioApp().getElementById("setting_sd_model_checkpoint")
    if (!sd_model) {
        // Forge workaround
        sd_model = gradioApp().getElementsByClassName("model_selection")[0]
    }
    if (!sd_model || !sd_model.querySelector(".eta-bar")) {
        image_browser_webui_ready = true
        image_browser_start()
    } else {
        // Set timeout for MutationObserver
        const startTime = Date.now()
        // 40 seconds in milliseconds
        const timeout = 40000
        const webuiObserver = new MutationObserver(function(mutationsList) {
            if (image_browser_debug) console.log("webuiObserver:start")
            let found = false
            outerLoop: for (let i = 0; i < mutationsList.length; i++) {
                let mutation = mutationsList[i];
                if (mutation.type === "childList") {
                    for (let j = 0; j < mutation.removedNodes.length; j++) {
                        let node = mutation.removedNodes[j];
                        if (node.nodeType === Node.ELEMENT_NODE && node.classList.contains("eta-bar")) {
                            found = true
                            break outerLoop;
                        }
                    }
                }
            }
            if (found || (Date.now() - startTime > timeout)) {
                image_browser_webui_ready = true
                webuiObserver.disconnect()
                if (image_browser_debug) console.log("webuiObserver:end")
                image_browser_start()
            }
        })
        webuiObserver.observe(gradioApp(), { childList:true, subtree:true })
    }
    if (image_browser_debug) console.log("image_browser_wait_for_webui:end")
}

async function image_browser_start_it_up() {
    if (image_browser_debug) console.log("image_browser_start_it_up:start")
    container = gradioApp().getElementById("image_browser_tabs_container")
    if (!container) {
        if (image_browser_debug) console.log("image_browser_start_it_up:deferred (container not mounted)")
        return
    }
    if (container.dataset.ibStarted === "1") return
    container.dataset.ibStarted = "1"
    let controls = container.querySelectorAll('[id*="_control_"]')
    controls.forEach(function(control) {
        control.style.pointerEvents = "none"
        control.style.cursor = "not-allowed"
        control.style.opacity = "0.65"
    })
    /*
    let warnings = container.querySelectorAll('[id*="_warning_box"]')
    warnings.forEach(function(warning) {
        warning.innerHTML = '<p style="font-weight: bold;">Waiting for webui...'
    })
    */

    image_browser_wait_for_webui()
    if (image_browser_debug) console.log("image_browser_start_it_up:end")
}

async function image_browser_lock(reason) {
    if (image_browser_debug) console.log("image_browser_lock:start")
    // Wait until lock removed
    let i = 0
    while (image_browser_state != "free") {
        await image_browser_delay(200)
        i = i + 1
        if (i === 150) {
            throw new Error("Still locked after 30 seconds. Please Reload UI.")
        }
    }
    // Lock
    image_browser_state = reason
    if (image_browser_debug) console.log("image_browser_lock:end")
}

async function image_browser_unlock() {
    if (image_browser_debug) console.log("image_browser_unlock:start")
    image_browser_state = "free"
    if (image_browser_debug) console.log("image_browser_unlock:end")
}

const image_browser_click_image = async function() {
    if (image_browser_debug) console.log("image_browser_click_image:start")
    await image_browser_lock("image_browser_click_image")
    const tab_base_tag = image_browser_current_tab()
    const container = gradioApp().getElementById(tab_base_tag + "_image_browser_container")
    let child = this
    let index = 0
    while ((child = child.previousSibling) != null) {
        if (child.nodeType === Node.ELEMENT_NODE) {
            index = index + 1
        }
    }
    const set_btn = container.querySelector(".image_browser_set_index")
    let curr_idx
    try {
        curr_idx = set_btn.getAttribute("img_index")
    } catch (e) {
        curr_idx = -1
    }
    if (curr_idx != index) {
        set_btn.setAttribute("img_index", index)
    }
    await image_browser_unlock()
    set_btn.click()
    if (image_browser_debug) console.log("image_browser_click_image:end")
}

async function image_browser_get_current_img(tab_base_tag, img_index, page_index, filenames, turn_page_switch, image_page_list, favorites_btn, to_dir_btn) {
    if (image_browser_debug) console.log("image_browser_get_current_img:start")
    await image_browser_lock("image_browser_get_current_img")
    img_index = gradioApp().getElementById(tab_base_tag + '_image_browser_set_index').getAttribute("img_index")
    await image_browser_unlock()
    if (image_browser_debug) console.log("image_browser_get_current_img:end")
    return [
        tab_base_tag,
        img_index,
        page_index,
        filenames,
        turn_page_switch,
        image_page_list,
        favorites_btn,
        to_dir_btn
    ]
}

async function image_browser_refresh_current_page_preview() { 
    if (image_browser_debug) console.log("image_browser_refresh_current_page_preview:start")
    await image_browser_delay(20)
    const tab_base_tag = image_browser_current_tab()
    const gallery = gradioApp().querySelector(`#${tab_base_tag}_image_browser`)
    if (!gallery) return
    const preview_div = gallery.querySelector('.preview')
    if (preview_div === null) {
        if (image_browser_debug) console.log("image_browser_refresh_current_page_preview:end")
        return
    }
    const set_btn = gallery.querySelector(".image_browser_set_index")
    const curr_idx = parseInt(set_btn.getAttribute("img_index"))
    const preview_thumbs = preview_div.querySelectorAll(".thumbnail-item.thumbnail-small")
    const gallery_items = preview_thumbs.length > 0 ? preview_thumbs : image_browser_grid_items(gallery)
    const curr_image = gallery_items[curr_idx]
    if (curr_image) {
        curr_image.click()
    }
    if (image_browser_debug) console.log("image_browser_refresh_current_page_preview:end")
}

async function image_browser_turnpage(tab_base_tag) {
    if (image_browser_debug) console.log("image_browser_turnpage:start")
    while (!image_browser_started) {
        await image_browser_delay(200)
    }
    const gallery = gradioApp().querySelector(`#${tab_base_tag}_image_browser`)
    try {
        const clear = image_browser_preview_close_btn(gallery)
        if (clear) {
            clear.dataset.ibIgnoreRenew = "1"
            clear.click()
        }
    } catch (e) {
        console.error(e)
    }

    // Scroll to top of grid
    try {
        const gridWrapElement = gradioApp().getElementById(tab_base_tag + "_image_browser_gallery").querySelector("div.grid-wrap")
        if (gridWrapElement) {
            gridWrapElement.scrollTop = 0
            gridWrapElement.scrollLeft = 0
        }
    } catch (e) { }

    image_browser_schedule_dom_sync()
    if (image_browser_debug) console.log("image_browser_turnpage:end")
}

async function image_browser_select_image(tab_base_tag, img_index, select_image) {
    if (image_browser_debug) console.log("image_browser_select_image:start")
    if (select_image) {
        await image_browser_lock("image_browser_select_image")
        const del_img_btn = gradioApp().getElementById(tab_base_tag + "_image_browser_del_img_btn")
        // Prevent delete button spam
        del_img_btn.style.pointerEvents = "none"
        del_img_btn.style.cursor = "not-allowed"
        del_img_btn.style.opacity = "0.65"        

        const gallery = gradioApp().getElementById(tab_base_tag + "_image_browser_gallery")
        const gallery_items = image_browser_grid_items(gallery)
        if (img_index >= gallery_items.length || gallery_items.length == 0) {
            const refreshBtn = gradioApp().getElementById(tab_base_tag + "_image_browser_renew_page")
            refreshBtn.dispatchEvent(new Event("click"))
        } else {
            const preview_thumbs = gallery.querySelectorAll(".preview .thumbnail-item.thumbnail-small")
            const curr_image = preview_thumbs[img_index] || gallery_items[img_index]
            if (curr_image) {
                curr_image.click()
            }
        }
        await image_browser_unlock()
    }
    if (image_browser_debug) console.log("image_browser_select_image:end")
}

async function image_browser_gototab(tabname) {
    if (image_browser_debug) console.log("image_browser_gototab:start")
    await image_browser_lock("image_browser_gototab")

    tabNav = image_browser_get_tab_nav(gradioApp().getElementById("tabs") || gradioApp())
    const tabNavChildren = tabNav ? tabNav.children : []
    let tabNavButtonNum
    if (typeof tabname === "number") {
        let buttonCnt = 0
        for (let i = 0; i < tabNavChildren.length; i++) {
            if (tabNavChildren[i].tagName === "BUTTON") {
                if (buttonCnt === tabname) {
                    tabNavButtonNum = i
                    break
                }
                buttonCnt++
            }
        }
    } else {
        for (let i = 0; i < tabNavChildren.length; i++) {
            if (tabNavChildren[i].tagName === "BUTTON" && tabNavChildren[i].textContent.trim() === tabname) {
                tabNavButtonNum = i
                break
            }
        }
    }
    let tabNavButton = tabNavChildren[tabNavButtonNum]
    tabNavButton.click()

    // Wait for click-action to complete
    const startTime = Date.now()
    // 60 seconds in milliseconds
    const timeout = 60000
    
    await image_browser_delay(100)
    while (!image_browser_is_tab_selected(tabNavButton)) {
        tabNavButton = tabNavChildren[tabNavButtonNum]
        if (Date.now() - startTime > timeout) {
            throw new Error("image_browser_gototab: 60 seconds have passed")
        }
        await image_browser_delay(200)
    }

    await image_browser_unlock()
    if (image_browser_debug) console.log("image_browser_gototab:end")
}

async function image_browser_get_image_for_ext(tab_base_tag, image_index) {
    if (image_browser_debug) console.log("image_browser_get_image_for_ext:start")
    const gallery = gradioApp().getElementById(tab_base_tag + "_image_browser_gallery")
    const image_browser_image = image_browser_grid_items(gallery)[image_index]

	const canvas = document.createElement("canvas")
	const image = document.createElement("img")
	image.src = image_browser_image.querySelector("img").src

	await image.decode()

	canvas.width = image.width
	canvas.height = image.height

	canvas.getContext("2d").drawImage(image, 0, 0)

    if (image_browser_debug) console.log("image_browser_get_image_for_ext:end")
	return canvas.toDataURL()
}

function image_browser_openoutpaint_send(tab_base_tag, image_index, image_browser_prompt, image_browser_neg_prompt, name = "WebUI Resource") {
    if (image_browser_debug) console.log("image_browser_openoutpaint_send:start")
    image_browser_get_image_for_ext(tab_base_tag, image_index)
		.then((dataURL) => {
			// Send to openOutpaint
			openoutpaint_send_image(dataURL, name)

			// Send prompt to openOutpaint
			const tab = get_uiCurrentTabContent().id

			const prompt = image_browser_prompt
            const negPrompt = image_browser_neg_prompt
            openoutpaint.frame.contentWindow.postMessage({
                key: openoutpaint.key,
                type: "openoutpaint/set-prompt",
                prompt,
                negPrompt,
            })

			// Change Tab
            image_browser_gototab("openOutpaint")
		})
    if (image_browser_debug) console.log("image_browser_openoutpaint_send:end")
}

async function image_browser_controlnet_send(toTabNum, tab_base_tag, image_index, controlnetNum, controlnetType) {
    if (image_browser_debug) console.log("image_browser_controlnet_send:start")
    // Logic originally based on github.com/fkunn1326/openpose-editor
    const dataURL = await image_browser_get_image_for_ext(tab_base_tag, image_index)
    const blob = await (await fetch(dataURL)).blob()
    const dt = new DataTransfer()
    dt.items.add(new File([blob], "ImageBrowser.png", { type: blob.type }))
    const list = dt.files

    await image_browser_gototab(toTabNum)
    const current_tabid = image_browser_webui_current_tab()
    const current_tab = current_tabid.replace("tab_", "")
    const tab_controlnet = gradioApp().getElementById(current_tab + "_controlnet")
    if (tab_controlnet) {
        let labelWrap = tab_controlnet.querySelector("#controlnet > .label-wrap") || tab_controlnet.querySelector(".label-wrap")
        let accordion = tab_controlnet.querySelector("#controlnet > .label-wrap > .icon") || (labelWrap && labelWrap.querySelector(".icon"))
        const isAccordionClosed = () => {
            if (labelWrap && labelWrap.classList.contains("open")) return false
            if (accordion && accordion.style && accordion.style.transform && accordion.style.transform.includes("rotate(90deg)")) return true
            return Boolean(labelWrap && !labelWrap.classList.contains("open"))
        }
        if (labelWrap && isAccordionClosed()) {
            labelWrap.click()
            const startTime = Date.now()
            const timeout = 60000
            await image_browser_delay(100)
            while (isAccordionClosed()) {
                labelWrap = tab_controlnet.querySelector("#controlnet > .label-wrap") || tab_controlnet.querySelector(".label-wrap")
                accordion = tab_controlnet.querySelector("#controlnet > .label-wrap > .icon") || (labelWrap && labelWrap.querySelector(".icon"))
                if (Date.now() - startTime > timeout) {
                    throw new Error("image_browser_controlnet_send/accordion: 60 seconds have passed")
                }
                await image_browser_delay(200)
            }
        }
    }    

    let inputImage
    let inputContainer
    if (controlnetType == "single") {
        inputImage = gradioApp().getElementById(current_tab + "_controlnet_ControlNet_input_image")
    } else {
        const tabs = gradioApp().getElementById(current_tab + "_controlnet_tabs")
        const tab_num = (parseInt(controlnetNum) + 1).toString()
        const cnTabSel = ":scope > .tab-wrapper > [role='tablist'] > button:nth-child(" + tab_num + "), :scope > .tab-nav > button:nth-child(" + tab_num + "), .tab-wrapper > [role='tablist'] > button:nth-child(" + tab_num + "), .tab-nav > button:nth-child(" + tab_num + ")"
        tab_button = tabs.querySelector(cnTabSel)
        tab_button?.click()
        // Wait for click-action to complete
        const startTime = Date.now()
        // 60 seconds in milliseconds
        const timeout = 60000
    
        await image_browser_delay(100)
        while (!image_browser_is_tab_selected(tab_button)) {
            tab_button = tabs.querySelector(cnTabSel)
            if (Date.now() - startTime > timeout) {
                throw new Error("image_browser_controlnet_send/tabs: 60 seconds have passed")
            }
            await image_browser_delay(200)
        }
        inputImage = gradioApp().getElementById(current_tab + "_controlnet_ControlNet-" + controlnetNum.toString() + "_input_image")
    }
    try {
        inputContainer = inputImage.querySelector('div[data-testid="image"]')
    } catch (e) {}

    const input = inputContainer.querySelector("input[type='file']")

    let clear
    try {
        clear = inputContainer.querySelector("button[aria-label='Remove Image']")
        if (clear) {
            clear.click()
        }
    } catch (e) {
        console.error(e)
    }

    try {
        // Wait for click-action to complete
        const startTime = Date.now()
        // 60 seconds in milliseconds
        const timeout = 60000
        while (clear) {
            clear = inputContainer.querySelector("button[aria-label='Remove Image']")
            if (Date.now() - startTime > timeout) {
                throw new Error("image_browser_controlnet_send/clear: 60 seconds have passed")
            }
            await image_browser_delay(200)
        }
    } catch (e) {
        console.error(e)
    }

    input.value = ""
    input.files = list
    const event = new Event("change", { "bubbles": true, "composed": true })
    input.dispatchEvent(event)
    if (image_browser_debug) console.log("image_browser_controlnet_send:end")
}

function image_browser_controlnet_send_txt2img(tab_base_tag, image_index, controlnetNum, controlnetType) {
    image_browser_controlnet_send(0, tab_base_tag, image_index, controlnetNum, controlnetType)
}
  
function image_browser_controlnet_send_img2img(tab_base_tag, image_index, controlnetNum, controlnetType) {
    image_browser_controlnet_send(1, tab_base_tag, image_index, controlnetNum, controlnetType)
}

function image_browser_class_add(tab_base_tag) {
    if (!tab_base_tag) return
    const browser_el = gradioApp().getElementById(tab_base_tag + '_image_browser')
    if (!browser_el || browser_el.dataset.ibClassesAdded) return
    browser_el.classList.add("image_browser_container")
    gradioApp().getElementById(tab_base_tag + '_image_browser_set_index')?.classList.add("image_browser_set_index")
    gradioApp().getElementById(tab_base_tag + '_image_browser_del_img_btn')?.classList.add("image_browser_del_img_btn")
    gradioApp().getElementById(tab_base_tag + '_image_browser_gallery')?.classList.add("image_browser_gallery")
    browser_el.dataset.ibClassesAdded = "1"
}

function btnClickHandler(tab_base_tag, btn) {
    if (image_browser_debug) console.log("btnClickHandler:start")
    image_browser_class_add(tab_base_tag)
    const tabs_box = gradioApp().getElementById("image_browser_tabs_container")
    if (tabs_box && tab_base_tag && !tabs_box.classList.contains(tab_base_tag)) {
        gradioApp().getElementById(tab_base_tag + "_image_browser_renew_page")?.click()
        tabs_box.classList.add(tab_base_tag)
    }
    image_browser_schedule_dom_sync()
    if (image_browser_debug) console.log("btnClickHandler:end")
}

function image_browser_init() {
    if (image_browser_debug) console.log("image_browser_init:start")
    const tab_base_tags = gradioApp().getElementById("image_browser_tab_base_tags_list")
    const tabs_container = gradioApp().getElementById("image_browser_tabs_container")
    if (tab_base_tags && tabs_container) {
        const image_browser_tab_base_tags_list = (tab_base_tags.querySelector("textarea")?.value || "").split(",").filter(Boolean)
        image_browser_tab_base_tags_list.forEach(function(tab_base_tag) {
            image_browser_class_add(tab_base_tag)
        })
        
        const tab_btns = tabs_container.querySelectorAll(':scope > .tab-wrapper > [role="tablist"] > button, :scope > .tab-nav > button') || []
        tab_btns.forEach(function(btn, i) {
            const tab_base_tag = image_browser_tab_base_tags_list[i]
            if (!tab_base_tag) return
            btn.setAttribute("tab_base_tag", tab_base_tag)
            btn.removeEventListener('click', () => btnClickHandler(tab_base_tag, btn))
            btn.addEventListener('click', () => btnClickHandler(tab_base_tag, btn))
        })
        //preload
        if (gradioApp().getElementById("image_browser_preload")?.querySelector("input")?.checked && tab_btns.length > 0) {
            setTimeout(function(){tab_btns[0].click()}, 100)
        }
    }
    image_browser_keydown()

    const image_browser_swipe = gradioApp().getElementById("image_browser_swipe")?.getElementsByTagName("input")[0]
    if (image_browser_swipe && image_browser_swipe.checked) {
        image_browser_touch()
    }
    if (image_browser_debug) console.log("image_browser_init:end")
}

async function image_browser_wait_for_gallery_btn(tab_base_tag){ 
    if (image_browser_debug) console.log("image_browser_wait_for_gallery_btn:start")
    await image_browser_delay(50)
    let tries = 0
    while (tries < 25) {
        const gal = gradioApp().getElementById(tab_base_tag + "_image_browser_gallery")
        if (gal && gal.getElementsByClassName("thumbnail-item").length > 0) break
        await image_browser_delay(100)
        tries++
    }
    if (image_browser_debug) console.log("image_browser_wait_for_gallery_btn:end")
}

function image_browser_sync_selected_from_gallery() {
    if (!image_browser_active()) return
    const current_tab = image_browser_current_tab()
    if (!current_tab) return
    const gallery_el = gradioApp().getElementById(current_tab + "_image_browser_gallery")
    if (!gallery_el) return
    const selected_btn = (
        gallery_el.querySelector(".preview .thumbnail-item.selected") ||
        gallery_el.querySelector(".grid-wrap .thumbnail-item.selected") ||
        gallery_el.querySelector(".thumbnail-item.selected")
    )
    if (selected_btn) {
        image_browser_click_image.call(selected_btn)
    }
}

function image_browser_hijack_console_log() {
    (function () {
        const oldLog = console.log
        console.log = function (message) {
            const formattedTime = new Date().toISOString().slice(0, -5).replace(/[TZ]/g, ' ').trim().replace(/\s+/g, '-').replace(/:/g, '-')
            image_browser_console_log = image_browser_console_log + formattedTime + " " + "image_browser.js: " + message + "\n"
            oldLog.apply(console, arguments)
        }
    })()
    image_browser_debug = true
}

function get_js_logs() {
    log_to_py = image_browser_console_log
    image_browser_console_log = ""
    return log_to_py
}

function isNumeric(str) {
    if (typeof str != "string") return false
    return !isNaN(str) && !isNaN(parseFloat(str))
}

function image_browser_get_tooltips(tab_base_tag) {
    const info_el = gradioApp().getElementById(tab_base_tag + "_image_browser_img_info")
    if (!info_el) return { info: {}, keys: [] }
    const tb = info_el.querySelector('[data-testid="textbox"], textarea, input')
    const raw = tb ? tb.value : "[]"
    const cached = image_browser_tooltip_cache[tab_base_tag]
    if (cached && cached.raw === raw) {
        return cached
    }
    let parsed = {}
    let keys = []
    try {
        const obj = JSON.parse(raw)
        if (obj && !Array.isArray(obj) && typeof obj === "object") {
            parsed = obj
            keys = Object.keys(obj)
        }
    } catch (e) {}
    const entry = { raw: raw, info: parsed, keys: keys }
    image_browser_tooltip_cache[tab_base_tag] = entry
    return entry
}

function image_browser_bind_thumbnail_list(items, tooltip_entry) {
    const filenames = tooltip_entry.keys
    const info = tooltip_entry.info
    items.forEach(function(gallery_item, i) {
        if (!gallery_item.dataset.ibClickBound) {
            gallery_item.addEventListener("click", image_browser_click_image, true)
            gallery_item.dataset.ibClickBound = "1"
        }
        const filename = filenames[i]
        if (filename && info[filename]) {
            const x = info[filename].x
            const y = info[filename].y
            if (isNumeric(x) && isNumeric(y)) {
                const title = x + "x" + y
                if (gallery_item.title !== title) {
                    gallery_item.title = title
                }
            }
        }
    })
}

function image_browser_sync_tab_dom(tab_base_tag) {
    if (!tab_base_tag) return
    image_browser_class_add(tab_base_tag)
    const gallery_el = gradioApp().getElementById(tab_base_tag + "_image_browser_gallery")
    if (!gallery_el) return

    const tooltip_entry = image_browser_get_tooltips(tab_base_tag)
    const grid_items = image_browser_grid_items(gallery_el)
    image_browser_bind_thumbnail_list(grid_items, tooltip_entry)

    const preview_thumbs = gallery_el.querySelectorAll(".preview .thumbnail-item.thumbnail-small")
    if (preview_thumbs.length > 0) {
        image_browser_bind_thumbnail_list(preview_thumbs, tooltip_entry)
    }

    const preview_img_btn = gallery_el.querySelector(".preview .image-button")
    if (preview_img_btn && !preview_img_btn.dataset.ibNavBound) {
        preview_img_btn.addEventListener("click", function() {
            requestAnimationFrame(image_browser_sync_selected_from_gallery)
        })
        preview_img_btn.dataset.ibNavBound = "1"
    }

    const cls_btn = image_browser_preview_close_btn(gallery_el)
    if (cls_btn && !cls_btn.dataset.ibCloseBound) {
        cls_btn.addEventListener("click", function() {
            if (cls_btn.dataset.ibIgnoreRenew === "1") {
                delete cls_btn.dataset.ibIgnoreRenew
                return
            }
            image_browser_renew_page(tab_base_tag)
        }, false)
        cls_btn.dataset.ibCloseBound = "1"
    }
}

function image_browser_schedule_dom_sync() {
    if (image_browser_raf_pending) return
    image_browser_raf_pending = true
    requestAnimationFrame(function() {
        image_browser_raf_pending = false
        if (!image_browser_active()) return
        const current_tab = image_browser_current_tab()
        if (current_tab) {
            image_browser_class_add(current_tab)
            image_browser_sync_tab_dom(current_tab)
        }
        const dbg_el = gradioApp().getElementById("image_browser_debug_level_option")
        if (dbg_el && !image_browser_debug) {
            const debug_level_option = dbg_el.querySelector("textarea, input")?.value
            if (debug_level_option == "javascript" || debug_level_option == "capture") {
                image_browser_hijack_console_log()
            }
        }
    })
}

function image_browser_start() {
    if (image_browser_debug) console.log("image_browser_start:start")
    image_browser_init()

    const mutationObserver = new MutationObserver(function() {
        if (!image_browser_active()) return
        image_browser_schedule_dom_sync()
    })
    const observeTarget = gradioApp().getElementById("tab_image_browser") || gradioApp()
    mutationObserver.observe(observeTarget, { childList: true, subtree: true })
    image_browser_started = true
    image_browser_schedule_dom_sync()
    image_browser_activate_controls()
    if (image_browser_debug) console.log("image_browser_start:end")
}

async function image_browser_activate_controls() {
    if (image_browser_debug) console.log("image_browser_activate_controls:start")
    await image_browser_delay(500)
    container = gradioApp().getElementById("image_browser_tabs_container")
    if (!container) return
    let controls = container.querySelectorAll('[id*="_control_"]')
    controls.forEach(function(control) {
        control.style.pointerEvents = "auto"
        control.style.cursor = "default"
        control.style.opacity = "1"
    })
    /*
    let warnings = container.querySelectorAll('[id*="_warning_box"]')
    warnings.forEach(function(warning) {
        warning.innerHTML = ""
    })
    */
    if (image_browser_debug) console.log("image_browser_activate_controls:end")
}

function image_browser_img_show_progress_update(tab_base_tag) {
    if (image_browser_debug) console.log("image_browser_img_show_progress_update:start")
    image_browser_img_show_in_progress = false
    // Prevent delete button spam
    const del_img_btn = gradioApp().getElementById(tab_base_tag + "_image_browser_del_img_btn")
    del_img_btn.style.pointerEvents = "auto"
    del_img_btn.style.cursor = "default"
    del_img_btn.style.opacity = "1"
    if (image_browser_debug) console.log("image_browser_img_show_progress_update:end")
}

function image_browser_renew_page(tab_base_tag) {
    if (image_browser_debug) console.log("image_browser_renew_page:start")
    gradioApp().getElementById(tab_base_tag + '_image_browser_renew_page').click()
    if (image_browser_debug) console.log("image_browser_renew_page:end")
}

function image_browser_current_tab() {
    if (image_browser_debug) console.log("image_browser_current_tab:start")
    const containerEl = gradioApp().getElementById("image_browser_tabs_container")
    const tab_base_tags = gradioApp().getElementById("image_browser_tab_base_tags_list")
    if (!containerEl || !tab_base_tags) return null
    const tabs = containerEl.querySelectorAll('[id$="_image_browser_container"]')
    const image_browser_tab_base_tags_list = tab_base_tags.querySelector("textarea").value.split(",").sort((a, b) => b.length - a.length)
    for (const element of tabs) {
      if (image_browser_is_panel_visible(element)) {
        const id = element.id
        const tab_base_tag = image_browser_tab_base_tags_list.find(element => id.startsWith(element)) || null
        if (image_browser_debug) console.log("image_browser_current_tab:end")
        return tab_base_tag
      }
    }
    if (image_browser_debug) console.log("image_browser_current_tab:end")
}

function image_browser_webui_current_tab() {
    if (image_browser_debug) console.log("image_browser_webui_current_tab:start")
    const tabs = gradioApp().querySelectorAll("#tabs > [id^='tab_'], #tabs [role='tabpanel'][id^='tab_']")
    let id
    for (const element of tabs) {
      if (image_browser_is_panel_visible(element)) {
        id = element.id
        break
      }
    }
    if (image_browser_debug) console.log("image_browser_webui_current_tab:end")
    return id
}

function image_browser_active() {
    if (image_browser_debug) console.log("image_browser_active:start")
    const ext_active = gradioApp().getElementById("tab_image_browser")
    if (image_browser_debug) console.log("image_browser_active:end")
    return ext_active && ext_active.style.display !== "none"
}

async function image_browser_delete_key(tab_base_tag) {
    const deleteBtn = gradioApp().getElementById(tab_base_tag + "_image_browser_del_img_btn")

    // Wait for img_show to end and deleteBtn to be active again
    const startTime = Date.now()
    // 60 seconds in milliseconds
    const timeout = 60000
    
    await image_browser_delay(100)
    while (image_browser_img_show_in_progress || deleteBtn.style.pointerEvents == "none") {
        if (Date.now() - startTime > timeout) {
            throw new Error("image_browser_delete_key: 60 seconds have passed / " + image_browser_img_show_in_progress + " / " + deleteBtn.style.pointerEvents)
        }
        await image_browser_delay(200)
    }

    deleteBtn.dispatchEvent(new Event("click"))
}

function image_browser_keydown() {
    if (image_browser_debug) console.log("image_browser_keydown:start")
    gradioApp().addEventListener("keydown", function(event) {
        // If we are not on the Image Browser Extension, dont listen for keypresses
        if (!image_browser_active()) {
            if (image_browser_debug) console.log("image_browser_keydown:end")
            return
        }

        // If the user is typing in an input field, dont listen for keypresses
        let target
        if (!event.composed) { // We shouldn't get here as the Shadow DOM is always active, but just in case
            target = event.target
        } else {
            target = event.composedPath()[0]
        }
        if (!target || target.nodeName === "INPUT" || target.nodeName === "TEXTAREA") {
            if (image_browser_debug) console.log("image_browser_keydown:end")
            return
        }

        const tab_base_tag = image_browser_current_tab()

        // Listens for keypresses 0-5 and updates the corresponding ranking (0 is the last option, None)
        if (event.code >= "Digit0" && event.code <= "Digit5") {
            const selectedValue = event.code.charAt(event.code.length - 1)
            const radioInputs = gradioApp().getElementById(tab_base_tag + "_control_image_browser_ranking").getElementsByTagName("input")
            for (const input of radioInputs) {
                if (input.value === selectedValue || (selectedValue === '0' && input === radioInputs[radioInputs.length - 1])) {
                    input.checked = true
                    input.dispatchEvent(new Event("change"))
                    break
                }
            }
        }

        const mod_keys = gradioApp().querySelector(`#${tab_base_tag}_image_browser_mod_keys textarea`).value
        let modifiers_pressed = false
        if (mod_keys.indexOf("C") !== -1 && mod_keys.indexOf("S") !== -1) {
            if (event.ctrlKey && event.shiftKey) {
                modifiers_pressed = true
            }
        } else if (mod_keys.indexOf("S") !== -1) {
            if (!event.ctrlKey && event.shiftKey) {
                modifiers_pressed = true
            }
        } else {
            if (event.ctrlKey && !event.shiftKey) {
                modifiers_pressed = true
            }
        }

        let modifiers_none = false
        if (!event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey) {
            modifiers_none = true
        }

        if (event.code == "KeyF" && modifiers_none) {
            if (tab_base_tag == "image_browser_tab_favorites") {
                if (image_browser_debug) console.log("image_browser_keydown:end")
                return
            }
            const favoriteBtn = gradioApp().getElementById(tab_base_tag + "_image_browser_favorites_btn")
            favoriteBtn.dispatchEvent(new Event("click"))
        }

        if (event.code == "KeyR" && modifiers_none) {
            const refreshBtn = gradioApp().getElementById(tab_base_tag + "_control_image_browser_refresh_index") || gradioApp().getElementById(tab_base_tag + "_image_browser_renew_page")
            refreshBtn.dispatchEvent(new Event("click"))
        }

        if (event.code == "Delete" && modifiers_none) {
            image_browser_delete_key(tab_base_tag)
        }

        if (event.code == "ArrowLeft" && modifiers_pressed) {
            const prevBtn = gradioApp().getElementById(tab_base_tag + "_control_image_browser_prev_page")
            prevBtn.dispatchEvent(new Event("click"))
        }

        if (event.code == "ArrowLeft" && modifiers_none) {
            image_browser_img_show_in_progress = true
            const tab_base_tag = image_browser_current_tab()
            const gallery = gradioApp().querySelector(`#${tab_base_tag}_image_browser`)
            const gallery_items = image_browser_grid_items(gallery)
            const thumbnails = gallery_items.length
            if (thumbnails === 0) return
            const set_btn = gradioApp().querySelector(`#${tab_base_tag}_image_browser .image_browser_set_index`)
            const curr_idx = parseInt(set_btn.getAttribute("img_index"))
            let new_idx = (isNaN(curr_idx) ? 0 : curr_idx) - 1
            if (new_idx < 0) {
                new_idx = thumbnails - 1
            }
            set_btn.setAttribute("img_index", new_idx)
            image_browser_refresh_current_page_preview()
        }
        
        if (event.code == "ArrowRight" && modifiers_pressed) {
            const nextBtn = gradioApp().getElementById(tab_base_tag + "_control_image_browser_next_page")
            nextBtn.dispatchEvent(new Event("click"))
        }

        if (event.code == "ArrowRight" && modifiers_none) {
            image_browser_img_show_in_progress = true
            const tab_base_tag = image_browser_current_tab()
            const gallery = gradioApp().querySelector(`#${tab_base_tag}_image_browser`)
            const gallery_items = image_browser_grid_items(gallery)
            const thumbnails = gallery_items.length
            if (thumbnails === 0) return
            const set_btn = gradioApp().querySelector(`#${tab_base_tag}_image_browser .image_browser_set_index`)
            const curr_idx = parseInt(set_btn.getAttribute("img_index"))
            let new_idx = (isNaN(curr_idx) ? -1 : curr_idx) + 1
            if (new_idx > thumbnails - 1) {
                new_idx = 0
            }
            set_btn.setAttribute("img_index", new_idx)
            image_browser_refresh_current_page_preview()
        }
    })
    if (image_browser_debug) console.log("image_browser_keydown:end")
}

function image_browser_touch() {
    if (image_browser_debug) console.log("image_browser_touch:start")
    let touchStartX = 0
    let touchEndX = 0
    gradioApp().addEventListener("touchstart", function(event) {
        if (!image_browser_active()) {
            if (image_browser_debug) console.log("image_browser_touch:end")
            return
        }
        touchStartX = event.touches[0].clientX;
    })
    gradioApp().addEventListener("touchend", function(event) {
        if (!image_browser_active()) {
            if (image_browser_debug) console.log("image_browser_touch:end")
            return
        }
        touchEndX = event.changedTouches[0].clientX
        const touchDiffX = touchStartX - touchEndX
        if (touchDiffX > 50) {
            const tab_base_tag = image_browser_current_tab()
            const set_btn = gradioApp().querySelector(`#${tab_base_tag}_image_browser .image_browser_set_index`)
            const curr_idx = parseInt(set_btn.getAttribute("img_index"))
            if (curr_idx >= 1) {
                set_btn.setAttribute("img_index", curr_idx - 1)
                image_browser_refresh_current_page_preview()
            }
        } else if (touchDiffX < -50) {
            const tab_base_tag = image_browser_current_tab()
            const gallery = gradioApp().querySelector(`#${tab_base_tag}_image_browser`)
            const gallery_items = image_browser_grid_items(gallery)
            const thumbnails = gallery_items.length
            const set_btn = gradioApp().querySelector(`#${tab_base_tag}_image_browser .image_browser_set_index`)
            const curr_idx = parseInt(set_btn.getAttribute("img_index"))
            if (curr_idx + 1 < thumbnails) {
                set_btn.setAttribute("img_index", curr_idx + 1)
                image_browser_refresh_current_page_preview()
            }
        }
    })
    if (image_browser_debug) console.log("image_browser_touch:end")
}
