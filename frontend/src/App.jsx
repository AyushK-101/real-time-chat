import axios from "axios";
import { UserContextProvider } from "./UserContext";
import Routes from "./Routes";
import { apiUrl } from "./config";

axios.defaults.baseURL = apiUrl;
axios.defaults.withCredentials = true;

function App() {
  return (
    <UserContextProvider>
      <Routes />
    </UserContextProvider>
  );
}

export default App
