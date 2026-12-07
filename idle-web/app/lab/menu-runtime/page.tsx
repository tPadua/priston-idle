import MenuRuntime from '../../../components/MenuRuntime';
import {getLocalDevLogin} from '../../../lib/menu/dev-login-config';
export default function Page(){return <MenuRuntime devLogin={getLocalDevLogin()}/>;}
