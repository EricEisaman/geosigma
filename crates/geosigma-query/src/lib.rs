use geosigma_kernel::LonLat;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct BBox {
    pub west: f64,
    pub south: f64,
    pub east: f64,
    pub north: f64,
}

pub fn bbox_contains(bbox: BBox, point: LonLat) -> bool {
    point.lon >= bbox.west
        && point.lon <= bbox.east
        && point.lat >= bbox.south
        && point.lat <= bbox.north
}

pub fn mean(values: &[f64]) -> Option<f64> {
    if values.is_empty() {
        None
    } else {
        Some(values.iter().sum::<f64>() / values.len() as f64)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn filters_and_aggregates() {
        let bbox = BBox {
            west: -10.0,
            south: -5.0,
            east: 10.0,
            north: 5.0,
        };
        assert!(bbox_contains(bbox, LonLat { lon: 0.0, lat: 0.0 }));
        assert!(!bbox_contains(bbox, LonLat { lon: 20.0, lat: 0.0 }));
        assert_eq!(mean(&[1.0, 2.0, 3.0]), Some(2.0));
        assert_eq!(mean(&[]), None);
    }
}

pub mod wasm {
    use super::*;
    use wasm_bindgen::prelude::*;

    #[wasm_bindgen]
    pub fn bbox_contains_js(
        west: f64,
        south: f64,
        east: f64,
        north: f64,
        lon: f64,
        lat: f64,
    ) -> bool {
        bbox_contains(
            BBox { west, south, east, north },
            LonLat { lon, lat },
        )
    }
}
