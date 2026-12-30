import { mdiAccount, mdiLogoutVariant } from "@mdi/js";
import { Icon } from "@mdi/react";
import type { FC } from "react";
import { Button, Navbar } from "react-bulma-components";
import { useTranslation } from "react-i18next";
import { useAppContext } from "~/appContext";

interface LogInButtonProps {
	inNavBar: boolean;
}

const LogInButton: FC<LogInButtonProps> = ({ inNavBar }) => {
	const { t } = useTranslation();
	const {
		authState: { auth, osmUsername },
		handleLogIn,
		handleLogOut,
	} = useAppContext();

	if (auth?.authenticated()) {
		return (
			<Navbar.Item className="has-text-white" hoverable>
				<Navbar.Item className="has-text-white">
					<Icon className="icon mr-2" path={mdiAccount} size={1.0} />
					{osmUsername}
				</Navbar.Item>
				<Navbar.Dropdown className="has-background-success">
					<Navbar.Item
						onClick={handleLogOut}
						renderAs="a"
						className="has-background-success has-text-white"
					>
						<Icon path={mdiLogoutVariant} size={1.3} className="icon mr-2" />
						{t("navbar.logout")}
					</Navbar.Item>
				</Navbar.Dropdown>
			</Navbar.Item>
		);
	}
	return (
		<Navbar.Item renderAs="div" p={1}>
			<Button
				renderAs="button"
				color={inNavBar ? "white" : undefined}
				outlined
				onClick={handleLogIn}
			>
				{t("navbar.login")}
			</Button>
		</Navbar.Item>
	);
};

export default LogInButton;
