const coinGeckoService = require('../services/coinGeckoService');
const newsService = require('../services/newsService');

/**
 * Fetch top 100 or default set of coin price indexes
 */
exports.getLivePrices = async (req, res, next) => {
  try {
    const prices = await coinGeckoService.getCoinsData();
    res.status(200).json({
      success: true,
      prices
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Fetch coin history points for rendering graph canvases
 */
exports.getCoinHistory = async (req, res, next) => {
  try {
    const { coinId } = req.params;
    const { days = 7 } = req.query;
    
    const history = await coinGeckoService.getCoinHistory(coinId, days);
    res.status(200).json({
      success: true,
      history
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Fetch real-time live cryptocurrency news
 */
exports.getLiveNews = async (req, res, next) => {
  try {
    const news = await newsService.getLiveNews();
    res.status(200).json({
      success: true,
      news
    });
  } catch (error) {
    next(error);
  }
};
