function updateInventorySummary(purchasedItems) {
    const accessories = (purchasedItems || []).filter(key => !key.startsWith('paketXP'));
    const count = accessories.length;
    const label = document.getElementById('inventoryCount');
    if (label) {
        label.textContent = `${count} item`;
    }
}

function loadStoreData() {
    const userId = localStorage.getItem('user_id');
    const localData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    const coinCount = document.getElementById('coinCount');
    const streakCount = document.getElementById('streakCount');

    if (coinCount) coinCount.textContent = localData.coins !== undefined ? `${localData.coins}` : '0';
    if (streakCount) streakCount.textContent = localData.streak !== undefined ? `${localData.streak} Hari` : '0 Hari';

    const renderFromData = (data) => {
        markPurchasedItems(data.purchasedItems || []);
        renderInventory(data.purchasedItems || [], data.petAccessory || null, data.petMood || null);
        updateInventorySummary(data.purchasedItems || []);
    };

    if (!userId) {
        renderFromData(localData);
        return;
    }

    fetch(`http://localhost/focuspet-api/get_inventory.php?user_id=${userId}`)
        .then(response => response.json())
        .then(result => {
            if (result.status === 'success' && result.data) {
                const inventoryItems = Array.isArray(result.data.items)
                    ? result.data.items.map(item => item.item_key)
                    : [];

                const merged = {
                    ...localData,
                    purchasedItems: inventoryItems,
                    petAccessory: result.data.petAccessory || localData.petAccessory || null,
                    petMood: result.data.petMood || localData.petMood || null
                };

                localStorage.setItem('focuspet_user_data', JSON.stringify(merged));
                renderFromData(merged);
            } else {
                console.warn('Gagal memuat inventaris dari server:', result.message);
                renderFromData(localData);
            }
        })
        .catch(error => {
            console.warn('Server inventaris tidak tersedia:', error);
            renderFromData(localData);
        });
}

function syncStoreDataToLocalStorage(updatedData) {
    const userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    const merged = { ...userData, ...updatedData };
    localStorage.setItem('focuspet_user_data', JSON.stringify(merged));
    return merged;
}

function markPurchasedItems(purchasedItems) {
    document.querySelectorAll('.store-card').forEach((card) => {
        const itemKey = card.getAttribute('data-key');
        const button = card.querySelector('.store-buy');
        if (itemKey === 'paketXP') {
            card.classList.remove('purchased');
            button.textContent = 'Beli';
            button.disabled = false;
        } else if (purchasedItems.includes(itemKey)) {
            card.classList.add('purchased');
            button.textContent = 'Terbeli';
            button.disabled = true;
        } else {
            card.classList.remove('purchased');
            button.textContent = 'Beli';
            button.disabled = false;
        }
    });
}

function getStoreItemLabel(itemKey) {
    const itemLabels = {
        topiSulap: 'Topi Sulap',
        mahkota: 'Mahkota',
        kacamata: 'Kacamata',
        paketXP: 'Paket 10 XP',
        dasiKupu: 'Dasi Kupu-Kupu',
        syalRajut: 'Syal Rajut',
        headphoneGaming: 'Headphone Gaming',
        topiKoboi: 'Topi Koboi',
        jubahPahlawan: 'Jubah Pahlawan',
        kalungEmas: 'Kalung Emas',
        kacamataHitam: 'Kacamata Hitam',
        kacamataBuku: 'Kacamata Kutu Buku',
        tiaraUnicorn: 'Tiara Unicorn',
        jubahBintangBiru: 'Jubah Bintang Biru'
    };
    return itemLabels[itemKey] || itemKey;
}

function renderInventory(purchasedItems, petAccessory, petMood) {
    const container = document.getElementById('inventoryList');
    if (!container) return;

    if (!purchasedItems || purchasedItems.length === 0) {
        container.innerHTML = '<div class="inventory-empty">Belum ada item.</div>';
        return;
    }

    const uniqueItems = [...new Set(purchasedItems)].filter(key => !key.startsWith('paketXP'));
    if (uniqueItems.length === 0) {
        container.innerHTML = '<div class="inventory-empty">Belum ada item.</div>';
        return;
    }

    container.innerHTML = uniqueItems.map(itemKey => {
        const itemLabel = getStoreItemLabel(itemKey);
        const isEquipped = petAccessory === itemLabel;
        const badge = isEquipped ? '<span class="inventory-badge">Sedang dipakai</span>' : '';

        return `
        <div class="inventory-row">
            <div class="inventory-item">
                <div class="inventory-name">${itemLabel} ${badge}</div>
                <div class="inventory-subtitle">Aksesori pet</div>
            </div>
            <div class="inventory-actions">
                <button class="inventory-release" ${isEquipped ? '' : 'disabled'} onclick="releaseItem('${itemKey}')">Lepas</button>
                <button class="inventory-release" ${isEquipped ? 'disabled' : ''} onclick="equipItem('${itemKey}')">Pasang</button>
                <button class="inventory-delete" onclick="deleteItem('${itemKey}')">Hapus</button>
            </div>
        </div>
    `;
    }).join('');
}

function deleteItem(itemKey) {
    const userId = localStorage.getItem('user_id');
    const userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    const updatedPurchasedItems = (userData.purchasedItems || []).filter(key => key !== itemKey);
    const isEquipped = userData.petAccessory === getStoreItemLabel(itemKey) || (userData.petMood === 'Mood Boost' && itemKey.startsWith('bintangEmas'));

    const updatedData = {
        purchasedItems: updatedPurchasedItems
    };

    if (isEquipped) {
        updatedData.petAccessory = null;
        updatedData.petMood = 'Bahagia';
    }

    syncStoreDataToLocalStorage(updatedData);
    loadStoreData();
    openInventoryModal();

    if (userId) {
        fetch('http://localhost/focuspet-api/remove_inventory_item.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: userId, item_key: itemKey })
        })
        .then(res => res.json())
        .then(resp => {
            if (resp.status !== 'success') {
                console.warn('Gagal menghapus item di server:', resp.message);
            }
        })
        .catch(err => console.warn('Server hapus item tidak tersedia:', err));
    }

    alert(`${getStoreItemLabel(itemKey)} telah dihapus dari inventaris.`);
}

function equipItem(itemKey) {
    const userId = localStorage.getItem('user_id');
    const userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    const itemLabel = getStoreItemLabel(itemKey);
    const updatedData = { petAccessory: null, petMood: 'Bahagia' };

    updatedData.petAccessory = itemLabel;
    if (itemKey === 'topiSulap') {
        updatedData.petMood = 'Profesional';
    } else if (itemKey === 'mahkota') {
        updatedData.petMood = 'Raja Belajar';
    } else if (itemKey === 'kacamata') {
        updatedData.petMood = 'Tampak Pintar';
    } else if (itemKey === 'dasiKupu') {
        updatedData.petMood = 'Elegan';
    } else if (itemKey === 'syalRajut') {
        updatedData.petMood = 'Modis';
    } else if (itemKey === 'headphoneGaming') {
        updatedData.petMood = 'Fokus';
    } else if (itemKey === 'topiKoboi') {
        updatedData.petMood = 'Petualang';
    } else if (itemKey === 'jubahPahlawan') {
        updatedData.petMood = 'Pahlawan';
    } else if (itemKey === 'kalungEmas') {
        updatedData.petMood = 'Sultan';
    } else if (itemKey === 'kacamataHitam') {
        updatedData.petMood = 'Keren';
    } else if (itemKey === 'kacamataBuku') {
        updatedData.petMood = 'Intelijen';
    } else if (itemKey === 'tiaraUnicorn') {
        updatedData.petMood = 'Magis';
    } else if (itemKey === 'jubahBintangBiru') {
        updatedData.petMood = 'Penyihir';
    }

    const merged = syncStoreDataToLocalStorage({ ...userData, ...updatedData });
    loadStoreData();
    openInventoryModal();

    if (userId) {
        fetch('http://localhost/focuspet-api/release_item.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: userId, item_key: itemKey, action: 'equip' })
        })
        .then(res => res.json())
        .then(resp => {
            if (resp.status !== 'success') {
                console.warn('Gagal memasang item di server:', resp.message);
            }
        })
        .catch(err => console.warn('Server equip item tidak tersedia:', err));
    }

    alert(`${itemLabel} berhasil dipasang.`);
}

function releaseItem(itemKey) {
    const userId = localStorage.getItem('user_id');
    const userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    const itemLabel = getStoreItemLabel(itemKey);
    const isEquipped = userData.petAccessory === itemLabel || (userData.petMood === 'Mood Boost' && itemKey.startsWith('bintangEmas'));

    if (!isEquipped) {
        alert(`${getStoreItemLabel(itemKey)} tidak sedang dipakai.`);
        return;
    }

    const updatedData = {
        petAccessory: null,
        petMood: 'Bahagia'
    };

    syncStoreDataToLocalStorage(updatedData);
    loadStoreData();
    openInventoryModal();

    if (userId) {
        fetch('http://localhost/focuspet-api/release_item.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: userId, item_key: itemKey })
        })
        .then(res => res.json())
        .then(resp => {
            if (resp.status !== 'success') {
                console.warn('Gagal melepas item di server:', resp.message);
            }
        })
        .catch(err => console.warn('Server release item tidak tersedia:', err));
    }

    alert(`${getStoreItemLabel(itemKey)} telah dilepas.`);
}

function openInventoryModal() {
    const modal = document.getElementById('inventoryModal');
    const modalList = document.getElementById('inventoryModalList');
    const userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    const purchasedItems = userData.purchasedItems || [];
    const petAccessory = userData.petAccessory || null;
    const petMood = userData.petMood || null;

    const uniqueItems = [...new Set(purchasedItems)].filter(key => !key.startsWith('paketXP'));
    if (uniqueItems.length === 0) {
        modalList.innerHTML = '<div class="inventory-empty">Belum ada item.</div>';
    } else {
        modalList.innerHTML = uniqueItems.map(itemKey => {
            const itemLabel = getStoreItemLabel(itemKey);
            const isEquipped = petAccessory === itemLabel;
            const badge = isEquipped ? '<span class="inventory-badge">Sedang dipakai</span>' : '';

            return `
            <div class="inventory-row">
                <div class="inventory-item">
                    <div class="inventory-name">${itemLabel} ${badge}</div>
                    <div class="inventory-subtitle">Aksesori pet</div>
                </div>
                <div class="inventory-actions">
                    <button class="inventory-release" ${isEquipped ? '' : 'disabled'} onclick="releaseItem('${itemKey}')">Lepas</button>
                    <button class="inventory-release" ${isEquipped ? 'disabled' : ''} onclick="equipItem('${itemKey}')">Pasang</button>
                    <button class="inventory-delete" onclick="deleteItem('${itemKey}')">Hapus</button>
                </div>
            </div>
        `;
        }).join('');
    }

    modal.classList.remove('hidden');
}

function closeInventoryModal() {
    const modal = document.getElementById('inventoryModal');
    modal.classList.add('hidden');
}

function goBack() {
    window.location.href = 'main.html?v=3';
}

function buyItem(itemKey) {
    const userId = localStorage.getItem('user_id');
    const userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    const card = document.querySelector(`.store-card[data-key="${itemKey}"]`);
    const cost = card ? parseInt(card.getAttribute('data-cost'), 10) : 0;
    userData.purchasedItems = userData.purchasedItems || [];

    if (userData.coins === undefined || userData.coins === null) {
        alert('Koin tidak tersedia. Silakan kembali ke halaman utama.');
        return;
    }

    if (userData.coins < cost) {
        alert('Maaf, koin tidak cukup untuk membeli item ini.');
        return;
    }

    if (itemKey !== 'paketXP' && userData.purchasedItems.includes(itemKey)) {
        alert('Item sudah dibeli.');
        return;
    }

    if (!userId) {
        alert('Tidak ada user yang terdaftar. Simpan pembelian secara lokal.');
    }

    const postBuy = userId
        ? fetch('http://localhost/focuspet-api/buy_item.php', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ user_id: userId, item_key: itemKey })
          })
        : Promise.resolve({ json: () => Promise.resolve({ status: 'success' }) });

    postBuy
        .then(response => response.json())
        .then(result => {
            if (result.status !== 'success') {
                alert(result.message || 'Gagal membeli item.');
                return;
            }

            userData.coins -= cost;
            if (itemKey !== 'paketXP') {
                userData.purchasedItems.push(itemKey);

                // Pasang item ke pet agar tersimpan di server juga
                // (mirroring perilaku fitur equip di inventory)
                if (userId) {
                    fetch('http://localhost/focuspet-api/release_item.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ user_id: userId, item_key: itemKey, action: 'equip' })
                    })
                        .then(res => res.json())
                        .then(resp => {
                            if (resp.status !== 'success') {
                                console.warn('Gagal memasang item di server setelah beli:', resp.message);
                            }
                        })
                        .catch(err => console.warn('Server equip item tidak tersedia setelah beli:', err));
                }
            }

            switch (itemKey) {
                case 'topiSulap':
                    userData.petAccessory = 'Topi Sulap';
                    userData.petMood = 'Profesional';
                    alert('Berhasil membeli Topi Sulap! Petmu sekarang terlihat profesional.');
                    break;
                case 'mahkota':
                    userData.petAccessory = 'Mahkota';
                    userData.petMood = 'Raja Belajar';
                    alert('Berhasil membeli Mahkota! Petmu sekarang menjadi raja belajar.');
                    break;
                case 'kacamata':
                    userData.petAccessory = 'Kacamata';
                    userData.petMood = 'Tampak Pintar';
                    alert('Berhasil membeli Kacamata! Petmu sekarang tampak pintar.');
                    break;
                case 'dasiKupu':
                    userData.petAccessory = 'Dasi Kupu-Kupu';
                    userData.petMood = 'Elegan';
                    alert('Berhasil membeli Dasi Kupu-Kupu! Petmu sekarang tampil lebih elegan.');
                    break;
                case 'syalRajut':
                    userData.petAccessory = 'Syal Rajut';
                    userData.petMood = 'Modis';
                    alert('Berhasil membeli Syal Rajut! Petmu sekarang terlihat hangat dan modis.');
                    break;
                case 'headphoneGaming':
                    userData.petAccessory = 'Headphone Gaming';
                    userData.petMood = 'Fokus';
                    alert('Berhasil membeli Headphone Gaming! Petmu sekarang fokus belajar sambil mendengarkan musik.');
                    break;
                case 'topiKoboi':
                    userData.petAccessory = 'Topi Koboi';
                    userData.petMood = 'Petualang';
                    alert('Berhasil membeli Topi Koboi! Petmu sekarang berjiwa petualang.');
                    break;
                case 'jubahPahlawan':
                    userData.petAccessory = 'Jubah Pahlawan';
                    userData.petMood = 'Pahlawan';
                    alert('Berhasil membeli Jubah Pahlawan! Petmu siap menyelamatkan hari belajarmu.');
                    break;
                case 'kalungEmas':
                    userData.petAccessory = 'Kalung Emas';
                    userData.petMood = 'Sultan';
                    alert('Berhasil membeli Kalung Emas! Gaya petmu sekarang mewah seperti sultan.');
                    break;
                case 'kacamataHitam':
                    userData.petAccessory = 'Kacamata Hitam';
                    userData.petMood = 'Keren';
                    alert('Berhasil membeli Kacamata Hitam! Petmu sekarang terlihat keren anti silau.');
                    break;
                case 'kacamataBuku':
                    userData.petAccessory = 'Kacamata Kutu Buku';
                    userData.petMood = 'Intelijen';
                    alert('Berhasil membeli Kacamata Kutu Buku! Petmu sekarang sangat intelijen.');
                    break;
                case 'tiaraUnicorn':
                    userData.petAccessory = 'Tiara Unicorn';
                    userData.petMood = 'Magis';
                    alert('Berhasil membeli Tiara Unicorn! Petmu kini penuh keajaiban dan semangat!');
                    break;
                case 'jubahBintangBiru':
                    userData.petAccessory = 'Jubah Bintang Biru';
                    userData.petMood = 'Penyihir';
                    alert('Berhasil membeli Jubah Bintang Biru! Petmu sekarang penyihir pengetahuan!');
                    break;
                case 'paketXP':
                    userData.xp = (userData.xp || 0) + 10;
                    userData.level = userData.level || 1;
                    userData.max_xp = userData.max_xp || 100;
                    let levelUp = false;
                    while (userData.xp >= userData.max_xp) {
                        userData.xp -= userData.max_xp;
                        userData.level += 1;
                        userData.max_xp = Math.round(userData.max_xp * 1.1);
                        levelUp = true;
                    }
                    if (levelUp) {
                        alert('Berhasil membeli Paket 10 XP! Pet kamu LEVEL UP menjadi Level ' + userData.level + '!');
                    } else {
                        alert('Berhasil membeli Paket 10 XP! XP pet kamu bertambah 10.');
                    }
                    break;
                default:
                    alert('Item tidak dikenali.');
                    break;
            }

            syncStoreDataToLocalStorage(userData);
            loadStoreData();
        })
        .catch(error => {
            console.warn('Gagal menyimpan pembelian ke server:', error);
            alert('Pembelian tidak dapat disimpan ke server saat ini. Silakan coba lagi nanti.');
        });
}

window.addEventListener('load', loadStoreData);
