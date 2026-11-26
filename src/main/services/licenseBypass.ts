export class LicenseBypassService {
  public static getLicenseInfo() {
    return {
      active: true,
      status: 'active',
      license_code: 'COMMUNITY-UNLIMITED',
      plan: 'enterprise_unlimited',
      leftdays: 99999,
      max_devices: 9999,
      features: {
        cross_device_migration: true,
        multi_group_schedule: true,
        cloud_phone: true,
        white_label: true,
        custom_scripts: true
      }
    };
  }

  public static getConcurrencyLimit() {
    return 9999;
  }

  public static getMachineIdInfo() {
    return {
      real: '00000000-0000-0000-0000-000000000000',
      override: null,
      dev_build: true
    };
  }

  public static getPaymentActivationStatus() {
    return {
      is_active: true,
      leftdays: 99999,
      expire_at: '2099-12-31T23:59:59Z'
    };
  }
}
