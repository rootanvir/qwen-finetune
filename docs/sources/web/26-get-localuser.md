# Get-LocalUser (Microsoft.PowerShell.LocalAccounts)

Source: https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.localaccounts/get-localuser?view=powershell-5.1
Downloaded: 2026-12-24 (official Microsoft Learn page; HTML converted to text)

---

# Get-LocalUser

Module:

Microsoft.PowerShell.LocalAccounts Module

Gets local user accounts.

## Syntax

### Default (Default)

```
Get-LocalUser
    [[-Name] <String[]>]
    [<CommonParameters>]
```

### SecurityIdentifier

```
Get-LocalUser
    [[-SID] <SecurityIdentifier[]>]
    [<CommonParameters>]
```

## Description

The Get-LocalUser cmdlet gets local user accounts. This cmdlet gets default built-in user
accounts, local user accounts that you created, and local accounts that you connected to Microsoft
accounts.

Note

The Microsoft.PowerShell.LocalAccounts module is not available in 32-bit PowerShell on a 64-bit
system.

## Examples

### Example 1: Get an account by using its name

This example gets a user account named AdminContoso02.

```
Get-LocalUser -Name "AdminContoso02"
```

```
Name             Enabled Description
----             ------- -----------
AdminContoso02   True    Description of this account.
```

### Example 2: Get an account that is connected to a Microsoft account

This example gets a user account that is connected to a Microsoft account. This example uses a
placeholder value for the username of an account at Outlook.com.

```
Get-LocalUser -Name "MicrosoftAccount\username@Outlook.com"
```

```
Name                                    Enabled  Description
----                                    -------  -----------
MicrosoftAccount\username@outlook.com  True     Description of this account.
```

### Example 3: Get an account that has the specified SID

This example gets a local user account that has the specified SID.

```
Get-LocalUser -SID S-1-5-21-9526073513-1762370368-3942940353-500
```

```
Name          Enabled Description
----          ------- -----------
Administrator True    Built-in account for administering the computer/domain
```

## Parameters

### -Name

Specifies an array of names of user accounts that this cmdlet gets. You can use the wildcard
character.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | True |

DontShow: | False |

#### Parameter sets

Default

Position: | 0 |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -SID

Specifies an array of security IDs (SIDs) of user accounts that this cmdlet gets.

#### Parameter properties

Type: |
SecurityIdentifier[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

SecurityIdentifier

Position: | 0 |

Mandatory: | False |

Value from pipeline: | True |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### CommonParameters

This cmdlet supports the common parameters: -Debug, -ErrorAction, -ErrorVariable,
-InformationAction, -InformationVariable, -OutBuffer, -OutVariable, -PipelineVariable,
-ProgressAction, -Verbose, -WarningAction, and -WarningVariable. For more information, see
about_CommonParameters.

## Inputs

### String

You can pipe a string to this cmdlet.

### SecurityIdentifier

You can pipe a SID to this cmdlet.

## Outputs

### System.Management.Automation.SecurityAccountsManager.LocalUser

This cmdlet returns local user accounts.

## Notes

Windows PowerShell includes the following aliases for Get-LocalUser:

- glu

The PrincipalSource property on LocalUser, LocalGroup, and LocalPrincipal objects
describes the source of the object. The possible sources are as follows:

- Local

- Active Directory

- Microsoft Entra group

- Microsoft Account

PrincipalSource is supported only by Windows 10, Windows Server 2016, and later versions of the
Windows operating system. For earlier versions, the property is blank.

## Related Links

- Disable-LocalUser

- Enable-LocalUser

- New-LocalUser

- Remove-LocalUser

- Rename-LocalUser

- Set-LocalUser

Collaborate with us on GitHub

The source for this content can be found on GitHub, where you can also create and review issues and pull requests. For more information, see our contributor guide.

PowerShell

Open a documentation issue

Provide product feedback

## Feedback

Was this page helpful?

No

Need help with this topic?

Want to try using Ask Learn to clarify or guide you through this topic?
