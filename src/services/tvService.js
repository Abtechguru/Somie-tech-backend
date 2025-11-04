// tvService: placeholder for TV/billing services (simulated)
async function fetchChannels(provider) {
  await new Promise((r) => setTimeout(r, 100));
  return {
    provider,
    channels: [
      { id: 'CH001', name: 'News Network' },
      { id: 'CH002', name: 'Sports Channel' },
      { id: 'CH003', name: 'Movie Central' },
    ],
  };
}

async function subscribe({ provider, packageId, customer }) {
  await new Promise((r) => setTimeout(r, 180));
  return { success: true, subscriptionId: `sub_${Date.now()}`, provider, packageId, customer };
}

module.exports = { fetchChannels, subscribe };
