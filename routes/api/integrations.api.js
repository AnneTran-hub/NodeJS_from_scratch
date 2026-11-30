const axios = require('axios');
const router = require('express').Router();
const { requireBearer } = require('../../middlewares/auth');
const { ok, fail } = require('../../utils/response');
const {
  IntegrationError, cities, models, listProvinces, listWards,
  getWeather, getForecast, listModels, createBrief
} = require('../../services/integrations.service');

const invalidCity = 'city phải là hcm, hanoi hoặc danang.';

function isCity(city) {
  return typeof city === 'string' && Object.hasOwn(cities, city);
}

function weatherRoute(loadWeather) {
  return async (req, res) => {
    const { city = 'hcm' } = req.query;
    if (!isCity(city)) return fail(res, 400, invalidCity);
    return ok(res, await loadWeather(city));
  };
}

router.get('/provinces', async (req, res) => ok(res, await listProvinces()));

router.get('/provinces/:code/wards', async (req, res, next) => {
  const { code } = req.params;
  const provinceCode = Number(code);
  if (!/^\d{1,2}$/.test(code) || provinceCode < 1) {
    return fail(res, 400, 'Mã tỉnh thành phải là số từ 1 đến 99.');
  }
  try {
    return ok(res, await listWards(provinceCode));
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return fail(res, 404, 'Không tìm thấy tỉnh thành.');
    }
    return next(error);
  }
});

router.get('/weather', weatherRoute(getWeather));
router.get('/forecast', weatherRoute(getForecast));
module.exports = router;
