use geosigma_kernel::LonLat;

pub fn great_circle_distance_rad(a: LonLat, b: LonLat) -> f64 {
    let lat1 = a.lat.to_radians();
    let lat2 = b.lat.to_radians();
    let dlat = lat2 - lat1;
    let dlon = (b.lon - a.lon).to_radians();
    let h = (dlat / 2.0).sin().powi(2)
        + lat1.cos() * lat2.cos() * (dlon / 2.0).sin().powi(2);
    2.0 * h.sqrt().asin()
}

pub fn densify_segment_count(a: LonLat, b: LonLat, max_step_rad: f64) -> u32 {
    let distance = great_circle_distance_rad(a, b);
    if distance == 0.0 || max_step_rad <= 0.0 {
        return 1;
    }
    (distance / max_step_rad).ceil() as u32
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn measures_great_circle_distance() {
        let a = LonLat { lon: 0.0, lat: 0.0 };
        let b = LonLat { lon: 90.0, lat: 0.0 };
        let distance = great_circle_distance_rad(a, b);
        assert!((distance - std::f64::consts::FRAC_PI_2).abs() < 1e-12);
        assert_eq!(densify_segment_count(a, b, 0.1), 16);
    }
}

pub mod wasm {
    use super::*;
    use wasm_bindgen::prelude::*;

    #[wasm_bindgen]
    pub fn great_circle_distance_rad_js(
        lon1: f64,
        lat1: f64,
        lon2: f64,
        lat2: f64,
    ) -> f64 {
        great_circle_distance_rad(
            LonLat { lon: lon1, lat: lat1 },
            LonLat { lon: lon2, lat: lat2 },
        )
    }
}
