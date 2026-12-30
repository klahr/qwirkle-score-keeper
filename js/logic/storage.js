// Sites under the same github.io address share local storage, so keys get a prefix.
const PREFIX = 'qwirkle-score-keeper:';

// Returns defaultValue when nothing is saved or the saved data can't be read.
export function load(storage, key, defaultValue) {
  try {
    const text = storage.getItem(PREFIX + key);
    return text === null ? defaultValue : JSON.parse(text);
  } catch {
    return defaultValue;
  }
}

// Returns false when the data couldn't be removed.
export function remove(storage, key) {
  try {
    storage.removeItem(PREFIX + key);
    return true;
  } catch {
    return false;
  }
}

// Returns false when the data couldn't be saved, for example when storage is full.
export function save(storage, key, value) {
  try {
    storage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
