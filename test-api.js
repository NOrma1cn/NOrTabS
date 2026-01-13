const { fetchUserSpaceInfo } = require('./src/api/bilibili');

async function test() {
  try {
    console.log('Testing fetchUserSpaceInfo...');
    const result = await fetchUserSpaceInfo(21452510); // Test with a known UP
    console.log('Result:', result);
    if (result) {
      console.log('topPhoto:', result.topPhoto);
      console.log('topPhoto exists:', !!result.topPhoto);
    }
  } catch (e) {
    console.error('Error:', e.message);
  }
}

test();