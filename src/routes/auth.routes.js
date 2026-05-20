const express = require('express');
const router = express.Router();

// Placeholder — sẽ implement đầy đủ ở Ngày 5
// Mục đích hôm nay: kiểm tra server routing hoạt động đúng

router.get('/test', (req, res) => {
  res.json({
    success: true,
    message: 'Auth routes working!',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;